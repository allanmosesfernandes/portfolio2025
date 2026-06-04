import './globals.css';
import { Bebas_Neue, DM_Sans, Space_Mono, Cormorant_Garamond, EB_Garamond, Fraunces, Hanken_Grotesk } from 'next/font/google';
import MinimalNav from '@/components/MinimalNav';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import Script from 'next/script';

const bebasNeue = Bebas_Neue({
    subsets: ['latin'],
    weight: ['400'],
    variable: '--font-display',
});

const dmSans = DM_Sans({
    subsets: ['latin'],
    weight: ['300', '400', '500', '700'],
    variable: '--font-sans',
});

const spaceMono = Space_Mono({
    subsets: ['latin'],
    weight: ['400', '700'],
    variable: '--font-mono',
});

const cormorantGaramond = Cormorant_Garamond({
    subsets: ['latin'],
    weight: ['400', '500', '600', '700'],
    style: ['normal', 'italic'],
    variable: '--font-cormorant',
});

const ebGaramond = EB_Garamond({
    subsets: ['latin'],
    weight: ['400'],
    style: ['normal', 'italic'],
    variable: '--font-eb-garamond',
});

const fraunces = Fraunces({
    subsets: ['latin'],
    weight: ['300', '400', '500'],
    style: ['normal', 'italic'],
    variable: '--font-fraunces',
});

const hankenGrotesk = Hanken_Grotesk({
    subsets: ['latin'],
    weight: ['400', '500', '600'],
    variable: '--font-hanken',
});

export const metadata = {
    metadataBase: new URL('https://www.allanfernandes.dev'),
    openGraph: {
        siteName: 'Allan Fernandes',
        locale: 'en_GB',
        type: 'website',
    },
    twitter: {
        card: 'summary_large_image',
    },
};

export default function RootLayout({ children }) {
    return (
        <html lang="en">
            <head>
                <link rel="icon" type="image/png" href="/favicon.png" />
                <meta charSet="UTF-8" />
                <meta name="theme-color" content="#F5C800" />
            </head>
            <body
                className={`${bebasNeue.variable} ${dmSans.variable} ${spaceMono.variable} ${cormorantGaramond.variable} ${ebGaramond.variable} ${fraunces.variable} ${hankenGrotesk.variable} bg-ink text-paper antialiased font-sans`}
            >
                <MinimalNav />
                {children}
                <Analytics />
                <SpeedInsights />
                <Script src="https://scripts.simpleanalyticscdn.com/latest.js" />
            </body>
        </html>
    );
}
