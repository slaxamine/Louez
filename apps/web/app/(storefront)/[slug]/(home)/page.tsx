import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getLocale, getTranslations } from "next-intl/server";

import { GoogleReviewsSection } from "@/components/storefront/google-reviews-section";
import { GoogleRatingPill } from "@/components/storefront/home/google-rating-pill";
import { HomeInventory } from "@/components/storefront/home/home-inventory";
import { HomePeriodSearch } from "@/components/storefront/home/home-period-search";
import { StorefrontLink } from "@/components/storefront/ui/storefront-link";
import { HeroImageSlider } from "@/components/storefront/home/hero-image-slider";
import { StoreHero } from "@/components/storefront/home/store-hero";
import { StoreLocation } from "@/components/storefront/home/store-location";
import { StoreReassurance } from "@/components/storefront/home/store-reassurance";
import { PageTracker } from "@/components/storefront/page-tracker";
import { StoreStatusBadge } from "@/components/storefront/store-status-badge";
import {
  JsonLd,
  generateLocalBusinessSchema,
  generateStoreMetadata,
  generateWebSiteSchema,
  stripHtml,
} from "@/lib/seo";
import { getStoreBySlug } from "@/lib/storefront/get-store-by-slug";
import { loadHomePage } from "@/lib/storefront/home.queries";
import { sanitizeRichTextHtml } from "@/lib/util.rich-text";
import { resolveStoreContactChannels } from "@/lib/storefront/util.store-contact";
import { buildOpeningHoursSpecification } from "@/lib/utils/util.opening-hours";
import { resolveStoreHeroPresentation } from "@/lib/utils/util.store-hero";
import { getStorePeriodRules } from "@/lib/utils/util.store-period-rules";

interface StorefrontPageProps {
  params: Promise<{ slug: string }>;
}

// Keep public browse pages in the router cache for five minutes.
export const unstable_dynamicStaleTime = 300;

export const generateMetadata = async ({ params }: StorefrontPageProps): Promise<Metadata> => {
  const { slug } = await params;
  const [store, t, locale] = await Promise.all([
    getStoreBySlug(slug),
    getTranslations("storefront.meta"),
    getLocale(),
  ]);

  if (!store) {
    return { title: t("storeNotFound") };
  }

  return generateStoreMetadata(store, {
    title: t("homeTitle", { store: store.name }),
    description:
      stripHtml(store.tagline || "") ||
      (store.description ? stripHtml(store.description) : t("description", { store: store.name })),
    locale,
  });
};

const StorefrontPage = async ({ params }: StorefrontPageProps) => {
  const { slug } = await params;
  const t = await getTranslations("storefront");
  const data = await loadHomePage(slug, {
    others: t("availability.categoryBrowse.others"),
    othersDescription: t("availability.categoryBrowse.othersDescription"),
    all: t("catalog.allProducts"),
  });

  if (!data) {
    notFound();
  }

  const {
    store,
    settings,
    theme,
    heroImages,
    tagline,
    description,
    status,
    inventory,
    reassurance,
    place,
    sections,
  } = data;
  const ratingHref = place.showReviews ? "#reviews" : (place.details?.mapsUrl ?? null);
  const hero = resolveStoreHeroPresentation({ theme, imageCount: heroImages.length });

  return (
    <>
      <PageTracker page="home" />
      <JsonLd
        data={[
          generateLocalBusinessSchema(store, {
            openingHoursSpecification: buildOpeningHoursSpecification(settings.businessHours),
            mapUrl: place.details?.mapsUrl,
          }),
          generateWebSiteSchema(store),
        ]}
      />

      {store.slug === "italengins" ? (
        <section
          className="relative isolate overflow-hidden bg-zinc-950 text-white"
          data-slot="store-hero"
        >
          <HeroImageSlider images={heroImages} className="-z-20 [&_img]:object-[68%_center]" />
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-linear-to-r from-black/95 via-black/45 to-transparent max-md:via-black/55"
          />
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-xl px-xl py-12 sm:px-xxl md:py-16 lg:px-[calc(var(--space-xxl)*4/3)]">
            <p className="flex items-center gap-m text-sm font-bold tracking-[0.16em] uppercase">
              <span className="h-1 w-9 bg-primary" aria-hidden />
              Location BTP · Maroc
            </p>
            <h1 className="font-industrial text-[clamp(2.6rem,6.3vw,5.6rem)] leading-[0.97] font-bold tracking-tight uppercase">
              La puissance de
              <br />
              vos projets,
              <br />
              <span className="text-[color:var(--primary)]">notre expertise</span>
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-white/90">
              {stripHtml(tagline || description || "")}
            </p>
            <div className="w-full max-w-2xl text-foreground [&_[data-slot=home-period-search]]:rounded-md [&_[data-slot=home-period-search]]:p-l">
              <HomePeriodSearch rules={getStorePeriodRules(settings)} tone="floating" />
            </div>
            <StorefrontLink
              href="/catalog"
              className="border-b-2 border-primary pb-1 text-sm font-bold text-white hover:text-[color:var(--primary)]"
            >
              {t("hero.cta")}
            </StorefrontLink>
          </div>
        </section>
      ) : (
        <StoreHero
          name={store.name}
          tagline={tagline ? sanitizeRichTextHtml(tagline) : tagline}
          description={sanitizeRichTextHtml(description) || null}
          backgroundImages={heroImages}
          shape={hero.shape}
          align={hero.align}
          verticalAlign={hero.verticalAlign}
          badges={
            <>
              <StoreStatusBadge
                businessHours={settings.businessHours}
                timezone={settings.timezone}
                initialStatus={status}
                className={hero.textOnPhoto ? "bg-background/90 backdrop-blur" : undefined}
              />
              {sections.reviews && place.rating !== null ? (
                <GoogleRatingPill
                  rating={place.rating}
                  reviewCount={place.reviewCount}
                  href={ratingHref}
                  className={hero.shape === "split" ? "edge-s" : undefined}
                />
              ) : null}
            </>
          }
          footer={
            sections.reassurance ? (
              <StoreReassurance
                items={reassurance}
                tone={hero.textOnPhoto ? "onPhoto" : "onSurface"}
                className={hero.align === "center" ? "justify-center" : undefined}
              />
            ) : undefined
          }
        >
          <HomePeriodSearch
            rules={getStorePeriodRules(settings)}
            tone={hero.shape === "split" ? "flat" : "floating"}
          />
        </StoreHero>
      )}

      <div
        className={
          store.slug === "italengins"
            ? "[&_h2]:font-industrial [&_h2]:text-4xl [&_h2]:uppercase [&_h3]:font-bold [&_[data-slot=product-grid]]:grid-cols-1 sm:[&_[data-slot=product-grid]]:grid-cols-2 lg:[&_[data-slot=product-grid]]:grid-cols-3"
            : undefined
        }
      >
        <HomeInventory inventory={inventory} />
      </div>

      {sections.reviews && place.showReviews && place.details ? (
        <GoogleReviewsSection details={place.details} />
      ) : null}

      {sections.map && store.address ? (
        <StoreLocation
          name={store.name}
          address={store.address}
          contact={resolveStoreContactChannels(store)}
          latitude={store.latitude}
          longitude={store.longitude}
        />
      ) : null}
    </>
  );
};

export default StorefrontPage;
