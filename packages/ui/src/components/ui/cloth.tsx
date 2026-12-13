import type { CSSProperties, ReactNode } from "react";
import { Cloth as ClothEngine } from "../canvasui/cloth.tsx";
import { useHardwareAptoParaEfecto } from "../../lib/capacidad-grafica.ts";

export type ClothPin = "top" | "corners" | "left" | "right" | "bottom" | "none";

export interface ClothOptions {
  /** Where the cloth hangs from: a whole edge, its two top corners, or `"none"` to float. */
  readonly pin?: ClothPin;
  /** Wind blowing through the fabric (0 to 1). */
  readonly wind?: number;
  /** How stiff the fabric is, from silk (0) to canvas (1). */
  readonly stiffness?: number;
  /** How firmly the cloth pulls itself back flat after release (0 to 1). */
  readonly settle?: number;
  /** Grab the cloth and drag it around while keeping links, inputs and buttons working. */
  readonly drag?: boolean;
  /** Stay wherever dragged and folded instead of falling back. */
  readonly float?: boolean;
  /** How much the fabric follows the cursor as it brushes past (0 to 1). */
  readonly brush?: number;
  /** Strength of light and shade across folds (0 to 1). */
  readonly light?: number;
  /** Soft sheen where the fabric turns toward the light (0 to 1). */
  readonly sheen?: number;
  /** Visibility of the woven thread texture (0 to 1). */
  readonly weave?: number;
  /** Opacity of the cast shadow behind the cloth (0 to 1). */
  readonly shadow?: number;
  /** Corner radius of the fabric in CSS pixels. */
  readonly cornerRadius?: number;
  /** Fabric color behind transparent content, or `"auto"` to sample the page background. */
  readonly backing?: [number, number, number] | "auto";
  /** Perspective focal length in CSS pixels. */
  readonly perspective?: number;
  /** Simulation speed multiplier. */
  readonly speed?: number;
}

export interface ClothProps extends ClothOptions {
  readonly children: ReactNode;
  readonly className?: string;
  readonly style?: CSSProperties;
  /** When `true` (default), skips mounting WebGL2 on limited hardware or reduced motion. */
  readonly adaptarAlHardware?: boolean;
}

/**
 * Superficie WebGL2 de terceros (`@canvas-ui/cloth-react`) con contenido encima. En equipos con
 * hardware limitado o `prefers-reduced-motion` pinta los hijos sin montar el canvas.
 */
export function Cloth({ adaptarAlHardware = true, ...props }: ClothProps) {
  const hardwareApto = useHardwareAptoParaEfecto();

  if (adaptarAlHardware && !hardwareApto) {
    return (
      <div className={props.className} style={props.style}>
        {props.children}
      </div>
    );
  }

  return <ClothEngine {...props} />;
}
