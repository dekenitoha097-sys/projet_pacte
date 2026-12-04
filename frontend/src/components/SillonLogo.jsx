import logoBlanc from "../assets/Sillon_logo_White.png";
import logoNoir from "../assets/Sillon_logo_Black.png";

export default function SillonLogo({ variant = "dark", size = 34 }) {
  // variant="dark" (fond sombre) -> logo blanc | variant="light" (fond clair) -> logo noir
  const src = variant === "dark" ? logoBlanc : logoNoir;

  return (
    <img
      src={src}
      alt="Sillon"
      style={{
        height: `${size}px`,
        width: "auto",
        display: "block",
        objectFit: "contain",
      }}
    />
  );
}