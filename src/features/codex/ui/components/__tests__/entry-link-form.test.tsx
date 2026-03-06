import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { RelationPreset } from "@/core/types/codex";
import { EntryLinkForm } from "../entry-link-form";

const PRESETS: RelationPreset[] = [
  {
    key: "related",
    label: "관련",
    reverseLabel: "관련",
    fromCategories: ["character"],
    toCategories: ["character", "place"],
    propertyFields: [],
  },
];

describe("EntryLinkForm", () => {
  it("resets inline create category to the current entry category when dismissed", async () => {
    const user = userEvent.setup();

    render(
      <EntryLinkForm
        mode="create"
        currentEntryId="entry-1"
        currentEntryCategory="character"
        presets={PRESETS}
        availableEntries={[]}
        inlineCreate={async () => null}
        inlineCreateCategories={["character", "place"]}
        onSubmit={() => undefined}
        onCancel={() => undefined}
      />,
    );

    await user.click(screen.getByRole("button", { name: "새로 만들기" }));
    expect(screen.getByRole("button", { name: /등장인물/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /등장인물/ }));
    await user.click(screen.getByRole("button", { name: "장소" }));
    expect(screen.getByRole("button", { name: /장소/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "취소" }));

    await user.click(screen.getByRole("button", { name: "새로 만들기" }));
    expect(screen.getByRole("button", { name: /등장인물/ })).toBeInTheDocument();
  });
});
