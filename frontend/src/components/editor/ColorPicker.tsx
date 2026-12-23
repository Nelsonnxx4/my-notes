import { colorOptions } from "@/constant/colorPickerOptions";

interface Props {
  value: string;
  onChange: (color: string) => void;
  ink?: boolean;
}

const inkOptions = [{ name: "Ink", value: "#191a23" }, ...colorOptions];

export default function ColorPicker({ value, onChange, ink = false }: Props) {
  return (
    <div role="group" aria-label={ink ? "Ink colour" : "Page colour"} className="swatch-palette">
      {(ink ? inkOptions : colorOptions).map(color => (
        <button key={color.value} type="button" aria-label={color.name} title={color.name}
          aria-pressed={value.toLowerCase() === color.value.toLowerCase()}
          onClick={() => onChange(color.value)}>
          <span style={{ backgroundColor: color.value }} />
        </button>
      ))}
    </div>
  );
}
