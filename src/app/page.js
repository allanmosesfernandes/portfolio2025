import Homepage from "@/components/Homepage";
import { getSortedPostsData } from "./lib/posts";

export const dynamic = 'force-dynamic';

export const metadata = {
    title: 'Allan Fernandes — Software Engineer',
    description:
        'Allan Fernandes is a software engineer based in London, UK. Building cool things on the internet while caring deeply about accessibility and user experience.',
    alternates: {
        canonical: '/',
    },
    openGraph: {
        title: 'Allan Fernandes — Software Engineer',
        description:
            'Allan Fernandes is a software engineer based in London, UK. Building cool things on the internet while caring deeply about accessibility and user experience.',
        url: '/',
        images: [
            {
                url: '/og-image.png',
                width: 1200,
                height: 630,
                alt: 'Allan Fernandes — Software Engineer',
            },
        ],
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Allan Fernandes — Software Engineer',
        description:
            'Allan Fernandes is a software engineer based in London, UK. Building cool things on the internet while caring deeply about accessibility and user experience.',
        images: ['/og-image.png'],
    },
};

const personJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Allan Fernandes',
    url: 'https://www.allanfernandes.dev',
    image: 'https://www.allanfernandes.dev/og-image.png',
    jobTitle: 'Software Engineer',
    address: {
        '@type': 'PostalAddress',
        addressLocality: 'London',
        addressCountry: 'GB',
    },
    worksFor: {
        '@type': 'Organization',
        name: 'Printerpix',
        url: 'https://www.printerpix.co.uk/',
    },
    sameAs: [
        'https://github.com/allanmosesfernandes',
        'https://www.linkedin.com/in/allanmosesfernandes/',
        'https://www.goodreads.com/user/show/185760981-allan-fernandes',
    ],
};

export default async function Home() {
    const allPostsData = await getSortedPostsData();

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
            />
            <Homepage posts={allPostsData} />
        </>
    );
}
