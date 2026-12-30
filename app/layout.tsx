import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "leaflet/dist/leaflet.css";
import "./style.css";
import "./console.css";
import "./polish.css";
export const metadata = {
  title: "WASSAL DZ · Livraison intelligente",
  description: "La bonne adresse pour chaque colis en Algérie.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
