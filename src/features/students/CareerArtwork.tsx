const careerArtworkIds = new Set([
  'accountant', 'biomedical-technologist', 'civil-engineering-technician',
  'cybersecurity-analyst', 'data-analyst', 'digital-marketer', 'financial-planner',
  'human-resources-administrator', 'quantity-surveyor', 'registered-nurse',
  'social-worker', 'software-developer', 'teacher', 'ux-designer',
]);

export function careerArtworkId(id: string, suggested?: string) {
  return careerArtworkIds.has(id) ? id : suggested ?? 'careers-horizon';
}

export function CareerArtwork({ id, sizes, className, eager = false }: {
  id: string;
  sizes: string;
  className?: string;
  eager?: boolean;
}) {
  const path = `/images/careers/${id}`;
  return <img
    alt=""
    className={className}
    decoding="async"
    width="960"
    height="540"
    loading={eager ? 'eager' : 'lazy'}
    src={`${path}-400.webp`}
    srcSet={`${path}-400.webp 400w, ${path}-960.webp 960w`}
    sizes={sizes}
  />;
}
