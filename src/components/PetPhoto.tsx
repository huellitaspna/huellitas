import { useEffect, useState } from 'react';
import { getPhotoUrl } from '../lib/api';
import { PawIcon } from './Icons';

export function primaryPath(photos: { storage_path: string; is_primary: boolean }[] | undefined): string | null {
  if (!photos?.length) return null;
  return (photos.find((p) => p.is_primary) ?? photos[0]).storage_path;
}

/** Foto desde el bucket privado (URL firmada). Sin foto o con error: marcador con huella. */
export function PetPhoto({ path, size = 72, radius = 18, alt }: { path: string | null; size?: number; radius?: number; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setUrl(null);
    if (path) getPhotoUrl(path).then((u) => { if (active) setUrl(u); });
    return () => { active = false; };
  }, [path]);

  const box = { width: size, height: size, borderRadius: radius, flex: 'none' as const };
  if (url) return <img src={url} alt={alt} style={{ ...box, objectFit: 'cover' }} loading="lazy" onError={() => setUrl(null)} />;
  return (
    <span role="img" aria-label={`${alt} (sin foto)`} style={{ ...box, background: 'linear-gradient(135deg,var(--olive-500),var(--olive-700))', color: '#fff', display: 'grid', placeItems: 'center' }}>
      <PawIcon size={Math.round(size * 0.45)} />
    </span>
  );
}
