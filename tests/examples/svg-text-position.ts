import type { Locator } from '@playwright/test';

interface Point {
  x: number;
  y: number;
}

/** Where an SVG text starts and ends on its baseline, in page pixels. */
export interface SvgTextPosition {
  start: Point;
  end: Point;
}

/**
 * Read where an SVG text starts and ends on its baseline. Browsers report
 * different boxes around the same glyphs, so placement checks compare the
 * baseline, which every browser draws in the same place.
 */
export async function svgTextPosition(text: Locator): Promise<SvgTextPosition> {
  return text.evaluate(
    /** Convert the first and last glyph positions from SVG units to page pixels. */
    (element) => {
      const glyphs = element as SVGTextContentElement;
      const matrix = glyphs.getScreenCTM();
      if (!matrix) throw new Error('The SVG text is not rendered.');
      /** Map one SVG point onto the page. */
      const toPage = (point: DOMPoint): { x: number; y: number } => {
        const { x, y } = new DOMPoint(point.x, point.y).matrixTransform(matrix);
        return { x, y };
      };
      return {
        start: toPage(glyphs.getStartPositionOfChar(0)),
        end: toPage(glyphs.getEndPositionOfChar(glyphs.getNumberOfChars() - 1)),
      };
    },
  );
}
