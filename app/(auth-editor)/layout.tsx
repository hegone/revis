import {
  Gothic_A1,
  Gowun_Batang,
  Gowun_Dodum,
  IBM_Plex_Sans_KR,
  Nanum_Gothic,
  Nanum_Myeongjo,
  Song_Myung,
} from "next/font/google";
import { ToastProvider } from "@/core/ui/toast";

const nanumMyeongjo = Nanum_Myeongjo({
  variable: "--font-nanum-myeongjo",
  subsets: ["latin"],
  weight: ["400", "700"],
  preload: false,
});

const nanumGothic = Nanum_Gothic({
  variable: "--font-nanum-gothic",
  subsets: ["latin"],
  weight: ["400", "700"],
  preload: false,
});

const gowunBatang = Gowun_Batang({
  variable: "--font-gowun-batang",
  subsets: ["latin"],
  weight: ["400", "700"],
  preload: false,
});

const gowunDodum = Gowun_Dodum({
  variable: "--font-gowun-dodum",
  subsets: ["latin"],
  weight: ["400"],
  preload: false,
});

const ibmPlexSansKr = IBM_Plex_Sans_KR({
  variable: "--font-ibm-plex-sans-kr",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  preload: false,
});

const gothicA1 = Gothic_A1({
  variable: "--font-gothic-a1",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  preload: false,
});

const songMyung = Song_Myung({
  variable: "--font-song-myung",
  weight: ["400"],
});

export default async function AuthEditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <div
        className={`${nanumMyeongjo.variable} ${nanumGothic.variable} ${gowunBatang.variable} ${gowunDodum.variable} ${ibmPlexSansKr.variable} ${gothicA1.variable} ${songMyung.variable}`}
      >
        {children}
      </div>
    </ToastProvider>
  );
}
