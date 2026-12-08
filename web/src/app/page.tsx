import { OVERVIEW_COPY } from "@/content/copy";
import { FridgeHero } from "@/features/fridge/fridge-hero";
import { CatalogCharts } from "@/features/overview/catalog-charts";
import { CatalogKpis } from "@/features/overview/catalog-kpis";
import { UseCaseLinks } from "@/features/overview/use-case-links";

export default function OverviewPage() {
  return (
    <div className="flex flex-col gap-10">
      <FridgeHero />
      <UseCaseLinks />
      <section aria-labelledby="collection-heading" className="flex flex-col gap-4">
        <h2 id="collection-heading" className="text-section font-semibold">
          {OVERVIEW_COPY.collectionHeading}
        </h2>
        <CatalogKpis />
        <CatalogCharts />
      </section>
    </div>
  );
}
