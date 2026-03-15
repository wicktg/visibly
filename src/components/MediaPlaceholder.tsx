interface Props {
  variant: 'card' | 'steps'
}

export default function MediaPlaceholder({ variant }: Props) {
  const base = 'media-placeholder flex flex-col items-center justify-center gap-2 bg-[rgba(255,255,255,0.02)] border-[1.5px] border-dashed border-[#3a3a3a] rounded-xl text-[#4a4a4a] font-lato text-[0.7rem] font-bold tracking-[0.12em] uppercase select-none pointer-events-none'
  const variantClass = variant === 'card'
    ? 'w-full h-full rounded-t-[7px] rounded-b-none border-b-0'
    : 'w-full aspect-video h-auto'
  return <div className={`${base} ${variantClass}`} />
}
