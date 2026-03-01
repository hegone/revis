import { render, screen, waitFor } from "@testing-library/react";
import { InViewReveal } from "../../../app/(marketing)/_components/in-view-reveal";

describe("InViewReveal", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps content visible when IntersectionObserver is unavailable", async () => {
    vi.stubGlobal(
      "IntersectionObserver",
      undefined as unknown as typeof IntersectionObserver,
    );

    render(
      <InViewReveal>
        <span>landing-content</span>
      </InViewReveal>,
    );

    const wrapper = screen.getByText("landing-content").parentElement;
    await waitFor(() => {
      expect(wrapper).toHaveStyle({ opacity: "1", transform: "translateY(0)" });
    });
  });
});
