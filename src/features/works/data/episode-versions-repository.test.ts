import { describe, expect, it } from "vitest";
import { episodeVersionsRepository } from "./episode-versions-repository";

type AwaitableSelectQuery = {
  eq(column: string, value: unknown): AwaitableSelectQuery;
  is(column: string, value: null): AwaitableSelectQuery;
  order(): AwaitableSelectQuery;
  limit(): AwaitableSelectQuery;
  maybeSingle(): Promise<{ data: unknown; error: unknown }>;
  then<TResult1 = unknown, TResult2 = never>(
    onfulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2>;
};

describe("episodeVersionsRepository.createSnapshotForEpisode", () => {
  it("trims legacy auto snapshots when applying the retention limit", async () => {
    const triggerQueries: Array<string | null> = [];
    const deletedBatches: string[][] = [];

    const fakeSupabaseClient = {
      from(table: string) {
        if (table !== "episode_versions") {
          throw new Error(`Unexpected table: ${table}`);
        }

        return {
          select(columns: string, options?: { count?: "exact"; head?: boolean }) {
            const state: { trigger?: string | null } = {};
            const query: AwaitableSelectQuery = {
              eq(column: string, value: unknown) {
                if (column === "trigger") {
                  const trigger = String(value);
                  state.trigger = trigger;
                  triggerQueries.push(trigger);
                }
                return query;
              },
              is(column: string, value: null) {
                if (column === "trigger" && value === null) {
                  state.trigger = null;
                  triggerQueries.push(null);
                }
                return query;
              },
              order() {
                return query;
              },
              limit() {
                return query;
              },
              async maybeSingle() {
                if (columns !== "version_no") {
                  throw new Error(`Unexpected maybeSingle columns: ${columns}`);
                }
                return { data: { version_no: 50 }, error: null };
              },
              then<TResult1 = unknown, TResult2 = never>(
                onfulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
                onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
              ) {
                const resolve =
                  onfulfilled ??
                  ((value: unknown) => value as TResult1);
                const reject =
                  onrejected ??
                  undefined;

                if (columns === "id" && options?.count === "exact" && options?.head) {
                  return Promise.resolve({ count: 51, error: null }).then(resolve, reject);
                }
                if (columns === "id" && state.trigger === "autosave") {
                  return Promise.resolve({ data: [], error: null }).then(resolve, reject);
                }
                if (columns === "id" && state.trigger === "auto") {
                  return Promise.resolve({
                    data: [{ id: "legacy-auto-version-id" }],
                    error: null,
                  }).then(resolve, reject);
                }
                if (columns === "id" && state.trigger === null) {
                  return Promise.resolve({ data: [], error: null }).then(resolve, reject);
                }
                return Promise.reject(
                  new Error(`Unexpected awaited query: columns=${columns}, trigger=${String(state.trigger)}`),
                ).then(resolve, reject);
              },
            };
            return query;
          },
          insert(payload: {
            episode_id: string;
            char_count: number;
            trigger: string;
          }) {
            return {
              select() {
                return {
                  async single() {
                    return {
                      data: {
                        id: "11111111-1111-4111-8111-111111111111",
                        episode_id: payload.episode_id,
                        version_no: 51,
                        char_count: payload.char_count,
                        trigger: payload.trigger,
                        created_at: "2026-03-01T00:00:00.000Z",
                      },
                      error: null,
                    };
                  },
                };
              },
            };
          },
          delete() {
            return {
              async in(_column: string, ids: string[]) {
                deletedBatches.push(ids);
                return { error: null };
              },
            };
          },
        };
      },
    } as unknown as Parameters<
      typeof episodeVersionsRepository.createSnapshotForEpisode
    >[0];

    await episodeVersionsRepository.createSnapshotForEpisode(
      fakeSupabaseClient,
      {
        episodeId: "22222222-2222-4222-8222-222222222222",
        contentJson: { type: "doc" },
        contentText: "본문",
        charCount: 2,
        trigger: "autosave",
      },
    );

    expect(triggerQueries).toContain("auto");
    expect(deletedBatches).toEqual([["legacy-auto-version-id"]]);
  });
});
