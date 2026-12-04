import logo from "../../assets/atlas/atlas-logo.svg";
import logoWhite from "../../assets/atlas/atlas-logo-white.svg";
export default function AtlasLogo({variant="light",height=40}) {
 return <img src={variant === "dark" ? logoWhite : logo} alt="Atlas" style={{height,width:"auto",maxWidth:"100%"}} />;
}
