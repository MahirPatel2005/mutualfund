"use client";
import React, { useEffect, useState } from "react";
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

export default function FundChart({ code, interval }) {
const [series, setSeries] = useState(null);
useEffect(() => {
let mounted = true;
(async () => {
try {
const res = await fetch(`/api/funds/${code}/rollingreturn?series=true&interval=${interval}`);
const j = await res.json();
if (j.samples && Array.isArray(j.samples)) {
  // samples is oldest to newest
  const points = j.samples.map(s => ({ date: s.endDate, percentChange: s.simpleReturn }));
  if (mounted) setSeries(points);
}
} catch (e) {
// ignore
}
})();
return () => { mounted = false; };
}, [code, interval]);


if (!series) return <div>Loading chart data…</div>;

const data = {
  labels: series.map(d => d.date),
  datasets: [
    {
      label: `Rolling Return (${interval})`,
      data: series.map(d => d.percentChange),
      borderColor: 'rgb(59, 130, 246)',
      backgroundColor: 'rgba(59, 130, 246, 0.5)',
      tension: 0.1,
    },
  ],
};

const options = {
  responsive: true,
  plugins: {
    legend: {
      position: 'top',
    },
    title: {
      display: true,
      text: `Rolling Return Chart (${interval})`,
    },
  },
  scales: {
    y: {
      title: {
        display: true,
        text: 'Rolling Return (%)',
      },
    },
  },
};

return (
<div>
  <div style={{ width: '100%', height: 300 }}>
    <Line data={data} options={options} />
  </div>
</div>
);
}
