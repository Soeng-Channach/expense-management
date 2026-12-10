import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { useTheme } from '@/context/ThemeContext';

// Register Chart.js building blocks once for the whole app.
ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
);

ChartJS.defaults.font.family =
  '"Instrument Sans", system-ui, -apple-system, Segoe UI, Roboto, sans-serif';

/** Theme-aware colors for axes, grids and tooltips. */
export function useChartTheme() {
  const { darkMode } = useTheme();
  return {
    text: darkMode ? '#8da4a6' : '#586d70',
    grid: darkMode ? 'rgba(141,164,166,0.14)' : 'rgba(88,109,112,0.14)',
    tooltipBg: darkMode ? '#162b30' : '#ffffff',
    tooltipText: darkMode ? '#e4eeed' : '#0e2428',
    tooltipBorder: darkMode ? '#243d42' : '#dbe4e2',
    income: darkMode ? '#35b783' : '#1f9d6b',
    expense: darkMode ? '#ef6b5a' : '#e2513f',
  };
}
