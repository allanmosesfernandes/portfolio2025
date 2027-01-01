'use client';

import { useEffect, useRef } from 'react';
import { enableReading } from '../../../../public/reading-assets/client.js';

export default function ReadingContent({ html }) {
    const ref = useRef(null);
    useEffect(() => enableReading(ref.current), [html]);
    // The same escaped server-rendered markup is used by the offline preview.
    return (
        <div ref={ref} className="afmin reading-room" dangerouslySetInnerHTML={{ __html: html }} />
    );
}
