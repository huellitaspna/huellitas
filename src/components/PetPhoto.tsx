import { useEffect, useState } from 'react';
import { getPhotoUrl } from '../lib/api';
import { PawIcon } from './Icons';
import { SpeciesArt } from './illustrations';

export function primaryPath(photos: { storage_path: string; is_primary: boolean }[] | undefined): string | null {
  if (!photos?.length) return null;
  return (photos.find((p) => p.is_primary) ?? photos[0]).storage_path;
}

/** Foto desde el bucket privado (URL firmada). Sin foto o con error: marcador con huella. */
export function PetPhoto({ path, size = 72, radius = 18, alt, species }: { path: string | null; size?: number; radius?: number; alt: string; species?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setUrl(null);
    if (path) getPhotoUrl(path).then((u) => { if (active) setUrl(u); });
    return () => { active = false; };
  }, [path]);

  const box = { width: size, height: size, borderRadius: radius, flex: 'none' as const };
  if (url) return <img src={url} alt={alt} style={{ ...box, objectFit: 'cover' }} loading="lazy" onError={() => setUrl(null)} />;
  const art = <SpeciesArt species={species} />;
  const hasArt = species?.toLowerCase() === 'perro' || species?.toLowerCase() === 'gato';
  return (
    <span role="img" aria-label={`${alt} (sin foto)`} style={{ ...box, background: hasArt ? 'linear-gradient(165deg,#F3F6EC,#DCE8C4)' : 'linear-gradient(135deg,var(--olive-500),var(--olive-700))', color: '#fff', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
      {hasArt ? <span style={{ width: '86%', height: '86%', display: 'block', alignSelf: 'end' }}>{art}</span> : <PawIcon size={Math.round(size * 0.45)} />}
    </span>
  );
}
