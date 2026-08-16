// Trailing rolling average over a calendar-day window, robust to irregular
// (non-daily) sample spacing like monthly lab draws.
export function rollingAverage(points, windowDays) {
  const sorted = points.map((p, i) => ({ ...p, _i: i }));
  return sorted.map((point, idx) => {
    const endDate = new Date(point.date);
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - windowDays + 1);
    const inWindow = sorted.filter((p, i) => {
      if (i > idx) return false;
      const d = new Date(p.date);
      return d >= startDate && d <= endDate;
    });
    if (inWindow.length === 0) return null;
    const sum = inWindow.reduce((acc, p) => acc + p.value, 0);
    return sum / inWindow.length;
  });
}
