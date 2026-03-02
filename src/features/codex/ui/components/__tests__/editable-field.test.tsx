import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  EditableText,
  EditableTextarea,
  EditableSelect,
} from "../editable-field";

describe("EditableText", () => {
  it("displays value as text when not editing", () => {
    render(<EditableText value="강해린" onChange={vi.fn()} />);
    expect(screen.getByText("강해린")).toBeInTheDocument();
  });

  it("switches to input on click", async () => {
    render(<EditableText value="강해린" onChange={vi.fn()} />);
    await userEvent.click(screen.getByText("강해린"));
    expect(screen.getByRole("textbox")).toHaveValue("강해린");
  });

  it("calls onChange on blur", async () => {
    const onChange = vi.fn();
    render(<EditableText value="강해린" onChange={onChange} />);
    await userEvent.click(screen.getByText("강해린"));
    await userEvent.clear(screen.getByRole("textbox"));
    await userEvent.type(screen.getByRole("textbox"), "이수현");
    await userEvent.tab();
    expect(onChange).toHaveBeenCalledWith("이수현");
  });

  it("reverts on Escape", async () => {
    const onChange = vi.fn();
    render(<EditableText value="강해린" onChange={onChange} />);
    await userEvent.click(screen.getByText("강해린"));
    await userEvent.clear(screen.getByRole("textbox"));
    await userEvent.type(screen.getByRole("textbox"), "이수현");
    await userEvent.keyboard("{Escape}");
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("강해린")).toBeInTheDocument();
  });

  it("saves on Enter for single-line", async () => {
    const onChange = vi.fn();
    render(<EditableText value="강해린" onChange={onChange} />);
    await userEvent.click(screen.getByText("강해린"));
    await userEvent.clear(screen.getByRole("textbox"));
    await userEvent.type(screen.getByRole("textbox"), "이수현{Enter}");
    expect(onChange).toHaveBeenCalledWith("이수현");
  });

  it("shows placeholder when value is empty", () => {
    render(<EditableText value="" onChange={vi.fn()} placeholder="이름 입력..." />);
    expect(screen.getByText("이름 입력...")).toBeInTheDocument();
  });
});

describe("EditableTextarea", () => {
  it("displays value as paragraph when not editing", () => {
    render(<EditableTextarea value="긴 설명 텍스트" onChange={vi.fn()} />);
    expect(screen.getByText("긴 설명 텍스트")).toBeInTheDocument();
  });

  it("switches to textarea on click", async () => {
    render(<EditableTextarea value="긴 설명 텍스트" onChange={vi.fn()} />);
    await userEvent.click(screen.getByText("긴 설명 텍스트"));
    expect(screen.getByRole("textbox")).toHaveValue("긴 설명 텍스트");
  });
});

describe("EditableSelect", () => {
  const options = [
    { value: "A", label: "A" },
    { value: "B", label: "B" },
    { value: "S", label: "S" },
  ];

  it("displays current value as badge", () => {
    render(<EditableSelect value="A" options={options} onChange={vi.fn()} />);
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("opens dropdown on click and selects option", async () => {
    const onChange = vi.fn();
    render(<EditableSelect value="A" options={options} onChange={onChange} />);
    await userEvent.click(screen.getByText("A"));
    await userEvent.click(screen.getByText("S"));
    expect(onChange).toHaveBeenCalledWith("S");
  });
});
