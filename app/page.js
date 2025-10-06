export default function Home() {
  return (
    <main style={{padding:24,fontFamily:"sans-serif"}}>
      <h1>Mutual Fund Explorer - Backend</h1>
      <p>API endpoints available under <code>/api</code>.</p>
      <ul>
        <li>/api/funds</li>
        <li>/api/funds/[code]</li>
        <li>/api/calculators/sip?amount=5000&years=3&rate=12</li>
        <li>/api/calculators/stepup-sip?amount=5000&years=3&rate=12&step=5</li>
        <li>/api/portfolio/dummy</li>
      </ul>
    </main>
  );
}
