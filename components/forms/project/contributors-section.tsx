"use client";

import { useQuery } from "convex/react";
import { useDebounce } from "hooks-ts";
import { UserPlus, Users, X } from "lucide-react";
import { type KeyboardEvent, useState } from "react";
import { useController, useFormContext } from "react-hook-form";
import { AlertBox } from "~/components/molecules/alert-box";
import { ProfileAvatar } from "~/components/profile/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { api } from "~/convex/_generated/api";
import type { Id } from "~/convex/_generated/dataModel";
import { MAX_PROJECT_CONTRIBUTORS } from "~/lib/contributors";
import { cn } from "~/lib/utils";
import type { ProjectFormValues } from "./project-form";

const SUGGESTION_LIMIT = 6;
const SUGGESTION_DEBOUNCE_MS = 200;

function displayName(profile: { name: string; username: string }): string {
  return profile.name || `@${profile.username}`;
}

export function ContributorsSection() {
  const { control } = useFormContext<ProjectFormValues>();
  const {
    field: { value: contributors, onChange },
    fieldState: { error },
  } = useController({ control, name: "contributors" });

  const [input, setInput] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const currentProfile = useQuery(api.profiles.getForCurrentUser);
  const term = input.trim();
  const debouncedTerm = useDebounce(term, SUGGESTION_DEBOUNCE_MS);
  const results = useQuery(
    api.profiles.searchProfiles,
    debouncedTerm ? { q: debouncedTerm, limit: SUGGESTION_LIMIT } : "skip",
  );
  const selected = useQuery(
    api.profiles.getProfileSummaries,
    contributors.length > 0 ? { profileIds: contributors } : "skip",
  );

  const isMax = contributors.length >= MAX_PROJECT_CONTRIBUTORS;
  const suggestions = (results ?? []).filter(
    (profile) =>
      !contributors.includes(profile.profileId) &&
      profile.profileId !== currentProfile?._id,
  );
  const showSuggestions = isOpen && term.length > 0 && !isMax;

  function addContributor(profileId: Id<"profile">): void {
    setInput("");
    setIsOpen(false);
    setActiveIndex(-1);

    if (contributors.includes(profileId)) return;
    if (contributors.length >= MAX_PROJECT_CONTRIBUTORS) return;

    onChange([...contributors, profileId]);
  }

  function removeContributor(profileId: Id<"profile">): void {
    onChange(contributors.filter((current) => current !== profileId));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "Enter") {
      event.preventDefault();
      const highlighted =
        activeIndex >= 0 ? suggestions[activeIndex] : undefined;
      if (highlighted) addContributor(highlighted.profileId);
      return;
    }

    if (event.key === "Escape") {
      setIsOpen(false);
      return;
    }

    if (event.key === "Backspace" && input === "" && contributors.length > 0) {
      const last = contributors[contributors.length - 1];
      if (last) removeContributor(last);
      return;
    }

    if (!showSuggestions || suggestions.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) =>
        current <= 0 ? suggestions.length - 1 : current - 1,
      );
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-1 items-center gap-3 text-left">
          <div className="text-brand-primary bg-brand-black-450 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
            <Users size={15} />
          </div>

          <CardTitle className="text-foreground truncate text-base">
            Contributors{" "}
            {contributors.length > 0 ? (
              <span className="text-muted-foreground font-thin">
                — {contributors.length}/{MAX_PROJECT_CONTRIBUTORS}
              </span>
            ) : null}
          </CardTitle>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {error?.message && (
          <AlertBox severity="error" heading={error.message} />
        )}

        {selected && selected.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {selected.map((profile) => (
              <li key={profile.profileId}>
                <span className="border-border bg-muted flex items-center gap-2 rounded-full border py-1 pr-2 pl-1.5 text-sm">
                  <ProfileAvatar
                    name={displayName(profile)}
                    src={profile.profileImage ?? undefined}
                    className="size-6"
                  />
                  <span className="max-w-[16ch] truncate">
                    {displayName(profile)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeContributor(profile.profileId)}
                    aria-label={`Remove ${displayName(profile)}`}
                    className="text-muted-foreground hover:text-foreground rounded-full p-0.5 transition-colors hover:bg-white/10"
                  >
                    <X size={12} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">
            No contributors added yet.
          </p>
        )}

        <div className="relative">
          <label htmlFor="project-contributor-input" className="sr-only">
            Add a contributor
          </label>
          <UserPlus
            size={14}
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
          />
          <Input
            id="project-contributor-input"
            role="combobox"
            aria-expanded={showSuggestions}
            aria-controls="project-contributor-suggestions"
            aria-autocomplete="list"
            aria-activedescendant={
              showSuggestions && activeIndex >= 0
                ? `project-contributor-option-${activeIndex}`
                : undefined
            }
            autoComplete="off"
            disabled={isMax}
            value={input}
            placeholder={
              isMax
                ? `Maximum of ${MAX_PROJECT_CONTRIBUTORS} contributors reached`
                : "Search people by name or username"
            }
            className="pl-9"
            onChange={(event) => {
              setInput(event.target.value);
              setActiveIndex(-1);
              setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            onBlur={() => setIsOpen(false)}
          />

          {showSuggestions && (
            <div
              id="project-contributor-suggestions"
              role="listbox"
              className="border-border bg-popover absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-md border p-1 shadow-lg"
            >
              {results === undefined ? (
                <div className="text-muted-foreground px-3 py-2 text-sm">
                  Searching…
                </div>
              ) : suggestions.length === 0 ? (
                <div className="text-muted-foreground px-3 py-2 text-sm">
                  No people match “{term}”.
                </div>
              ) : (
                suggestions.map((profile, index) => (
                  <button
                    key={profile.profileId}
                    type="button"
                    id={`project-contributor-option-${index}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => addContributor(profile.profileId)}
                    className={cn(
                      "text-foreground/80 hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm transition-colors",
                      index === activeIndex &&
                        "bg-accent text-accent-foreground",
                    )}
                  >
                    <ProfileAvatar
                      name={displayName(profile)}
                      src={profile.profileImage ?? undefined}
                      className="size-8"
                    />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{displayName(profile)}</span>
                      <span className="text-muted-foreground truncate text-xs">
                        @{profile.username}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <p className="text-muted-foreground text-xs">
          Up to {MAX_PROJECT_CONTRIBUTORS} collaborators. Contributors are
          credited publicly but cannot edit the project.
        </p>
      </CardContent>
    </Card>
  );
}
