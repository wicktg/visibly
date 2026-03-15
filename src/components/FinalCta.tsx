export default function FinalCta() {
  return (
    <section className="bg-white">
      <div className="max-w-3xl mx-auto px-8 py-16 pb-32 flex flex-col items-center gap-8 md:gap-12">
        <div className="text-center">
          <h2 className="font-bricolage text-[1.875rem] font-bold tracking-tight text-[#0a0a0a] mt-4 mb-4 md:text-5xl md:mb-8">
            Your competitors are getting recommended by ChatGPT daily.
            <br />
            <span style={{ fontSize: '0.72em', opacity: 0.55 }}>You&apos;re not even on the list.</span>
          </h2>
          <p className="text-lg leading-7 text-[#737373]">
            Stop losing buyers to AI answers you never knew existed.
          </p>
        </div>
        <button className="inline-flex items-center justify-center gap-2 w-64 h-12 bg-[#0a0a0a] text-white border border-[#0a0a0a] rounded-lg text-[0.875rem] font-semibold cursor-pointer hover:bg-[#333] hover:border-[#333] transition-all">
          Get started
        </button>
      </div>
    </section>
  )
}
