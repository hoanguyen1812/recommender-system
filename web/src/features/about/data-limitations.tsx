import { ABOUT_COPY } from "@/content/about";

const POINTS = ABOUT_COPY.researchers.limitationPoints;

export function DataLimitations() {
  const points = [POINTS.users, POINTS.ratings, POINTS.times, POINTS.categories, POINTS.nutrition];
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 max-w-prose text-body text-pretty">
      {points.map((point) => (
        <li key={point}>{point}</li>
      ))}
    </ul>
  );
}
