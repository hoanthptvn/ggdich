import { screen } from 'electron';

export class WindowPosition {
  /**
   * Get the center position of the current monitor where the cursor is.
   */
  public getCenterPosition(width: number, height: number): { x: number, y: number } {
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursor);
    const workArea = display.workArea;

    const x = Math.round(workArea.x + (workArea.width - width) / 2);
    const y = Math.round(workArea.y + (workArea.height - height) / 2);

    return { x, y };
  }

  /**
   * Get position near the cursor, ensuring it doesn't overflow the screen.
   */
  public getCursorPosition(width: number, height: number): { x: number, y: number } {
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursor);
    
    let finalX = cursor.x + 5;
    let finalY = cursor.y + 10;
    
    // Đảm bảo không bị lấp bởi các viền màn hình
    if (finalX + width > display.bounds.x + display.bounds.width) {
      finalX = display.bounds.x + display.bounds.width - width - 10;
    }
    if (finalY + height > display.bounds.y + display.bounds.height) {
      finalY = display.bounds.y + display.bounds.height - height - 10;
    }
    if (finalX < display.bounds.x) {
      finalX = display.bounds.x + 10;
    }
    if (finalY < display.bounds.y) {
      finalY = display.bounds.y + 10;
    }

    return { x: Math.round(finalX), y: Math.round(finalY) };
  }
}

export const windowPosition = new WindowPosition();
