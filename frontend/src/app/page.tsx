export default function HomePage(): React.JSX.Element {
  return (
    <main className="container">
      <h1>UPCSoft — Catálogo de Productos UPC</h1>
      <p>
        Andamiaje inicial del frontend (Next.js + React + TypeScript). La
        interfaz de login, listado, detalle y CRUD se implementa en la fase de
        frontend según los contratos congelados en{' '}
        <code>ia/planes/api-contracts.md</code>.
      </p>
      <ul>
        <li>
          API: <code>{process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000'}</code>
        </li>
        <li>Roles: admin (CRUD completo) y manager (solo lectura).</li>
        <li>Credenciales demo: ver README.</li>
      </ul>
    </main>
  );
}
