import { fetchQuery } from "convex/nextjs";
import Link from "next/link";
import { AuthUserAvatar } from "~/components/profile/auth-user-avatar";
import { ProfileAvatar } from "~/components/profile/avatar";
import { api } from "~/convex/_generated/api";
import type { Id } from "~/convex/_generated/dataModel";

export type ShowCaseVideoProps = { projectId?: Id<"project"> };

export async function ShowCaseVideo(props: ShowCaseVideoProps) {
  const showcase = await fetchQuery(api.project.getShowcase, {
    projectId: props.projectId,
  }).catch(() => null);

  return (
    <div className="group bg-muted absolute inset-0 overflow-clip rounded-(--app-card-radius)">
      {/* biome-ignore lint/a11y/useMediaCaption: decorative showcase clip, no dialogue */}
      <video
        controls={false}
        playsInline
        autoPlay
        preload="metadata"
        loop
        className="h-full w-full object-cover"
      >
        {showcase?.sources.map(({ storageId, type, url }) =>
          url ? <source key={storageId} src={url} type={type} /> : null,
        )}
      </video>

      {showcase ? (
        <Link
          href={`/profile/${showcase.creator.username}`}
          aria-label={`View ${showcase.creator.name}'s profile`}
        >
          <div className="bg-background absolute end-0 bottom-0 m-2 flex items-center rounded-(--app-card-inner-radius) select-none">
            <span className="grid grid-cols-[0fr] transition-[grid-template-columns] duration-300 ease-out group-hover:grid-cols-[1fr]">
              <span className="overflow-hidden whitespace-nowrap">
                <span className="px-4 text-sm font-medium">
                  {showcase.creator.name}
                </span>
              </span>
            </span>
            <ProfileAvatar
              name={showcase.creator.name}
              className="bg-accent-foreground text-background size-12 rounded-(--app-card-inner-radius)!"
            />
          </div>
        </Link>
      ) : null}
    </div>
  );
}
