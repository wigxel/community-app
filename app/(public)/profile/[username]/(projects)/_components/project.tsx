"use client";
import { usePaginatedQuery } from "convex/react";
import { useMemo } from "react";
import LandingProjectCard from "~/app/_components/landing-project-card";
import { ProjectCardSkeleton } from "~/components/dashboard/projects/project-card-skeleton";
import { BaseEmptyState } from "~/components/layouts/empty-state";
import { StandardGridSkeleton } from "~/components/layouts/grid-skeleton";
import { StandardGrid } from "~/components/layouts/grids";
import { api } from "~/convex/_generated/api";
import type { BasicProject } from "~/types/models";
import { CONTRIBUTIONS_PORTAL_ID, LoadMoreButton } from "./load-more-button";

export type ProjectsProps = {
  userId: string;
  initialItems?: BasicProject[];
  initialContributions?: BasicProject[];
};

export const PAGE_SIZE = 12;

function mergeProjects(
  results: BasicProject[],
  initial: BasicProject[],
): BasicProject[] {
  if (results.length === 0) return initial;

  const paginatedIds = new Set(results.map((project) => project._id));
  return [
    ...results,
    ...initial.filter((project) => !paginatedIds.has(project._id)),
  ];
}

export default function ProfileProjects(props: ProjectsProps) {
  const {
    userId = "fallbackUserId",
    initialItems = [],
    initialContributions = [],
  } = props;

  const owned = usePaginatedQuery(
    api.project.listProjectByUserId,
    { userId },
    { initialNumItems: PAGE_SIZE },
  );
  const contributed = usePaginatedQuery(
    api.project.listContributedProjects,
    { userId },
    { initialNumItems: PAGE_SIZE },
  );

  const projects = useMemo(
    () => mergeProjects(owned.results, initialItems),
    [owned.results, initialItems],
  );
  const contributions = useMemo(
    () => mergeProjects(contributed.results, initialContributions),
    [contributed.results, initialContributions],
  );

  const isLoadingFirstPage =
    owned.status === "LoadingFirstPage" ||
    contributed.status === "LoadingFirstPage";

  if (
    isLoadingFirstPage &&
    projects.length === 0 &&
    contributions.length === 0
  ) {
    return (
      <StandardGridSkeleton size={PAGE_SIZE} Component={ProjectCardSkeleton} />
    );
  }

  if (projects.length === 0 && contributions.length === 0) {
    return <BaseEmptyState heading="No projects yet" />;
  }

  return (
    <>
      {projects.length > 0 && (
        <>
          <StandardGrid className="mb-12">
            {projects.map((project) => {
              return <LandingProjectCard key={project._id} project={project} />;
            })}
          </StandardGrid>
          <LoadMoreButton
            status={owned.status}
            onLoadMore={() => owned.loadMore(PAGE_SIZE)}
          />
        </>
      )}

      {contributions.length > 0 && (
        <section className="mt-12 flex flex-col gap-4">
          <h2 className="text-muted-foreground text-xs font-medium tracking-widest uppercase">
            Collaborating on
          </h2>
          <StandardGrid>
            {contributions.map((project) => {
              return <LandingProjectCard key={project._id} project={project} />;
            })}
          </StandardGrid>
          <LoadMoreButton
            portalId={CONTRIBUTIONS_PORTAL_ID}
            status={contributed.status}
            onLoadMore={() => contributed.loadMore(PAGE_SIZE)}
          />
        </section>
      )}
    </>
  );
}
