export function HeroIllustration() {
  return (
    <svg
      className="hero-art"
      viewBox="0 0 720 480"
      role="img"
      aria-labelledby="hero-illustration-title hero-illustration-desc"
    >
      <title id="hero-illustration-title">Neighbours walking together toward a warm shelter at sunset</title>
      <desc id="hero-illustration-desc">
        A hand-drawn scene with three people holding hands on sage hills, a warm house with a heart-shaped window,
        and a large amber sun behind the roof.
      </desc>
      <circle cx="536" cy="142" r="104" fill="#E7B66B" />
      <path
        d="M0 354c96-52 198-41 299-8 122 40 238 17 421-39v173H0V354Z"
        fill="#DCE4D4"
      />
      <path
        d="M0 393c132-41 239-19 351 6 126 28 253 2 369-22v103H0V393Z"
        fill="#A4B39A"
      />
      <path
        d="M0 433c128-23 245-3 360 11 122 14 228 7 360-7v43H0v-47Z"
        fill="#8FA286"
      />

      <g stroke="#283D34" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M76 338v42M118 338v42M218 344v40M265 344v40M328 322v53M370 322v53" />
      </g>

      <g>
        <circle cx="98" cy="218" r="30" fill="#B46B47" />
        <path
          d="M64 242c4-8 16-15 34-15s30 7 34 15l12 92H54l10-92Z"
          fill="#A84D2D"
        />
        <circle cx="244" cy="240" r="28" fill="#B46B47" />
        <path
          d="M211 266c5-9 16-15 33-15s28 6 33 15l11 81h-84l7-81Z"
          fill="#7D9277"
        />
        <circle cx="358" cy="215" r="29" fill="#9C6040" />
        <path
          d="M326 240c4-8 15-14 32-14s28 6 32 14l10 84h-80l6-84Z"
          fill="#E0A254"
        />
      </g>

      <g fill="none" stroke="#B46B47" strokeWidth="10" strokeLinecap="round">
        <path d="M130 265c24 8 43 9 58 2" />
        <path d="M278 275c22-8 35-12 48-12" />
      </g>

      <g>
        <path d="m444 222 132 104" fill="none" stroke="#52392B" strokeWidth="17" strokeLinecap="round" />
        <path d="m576 222-132 104" fill="none" stroke="#52392B" strokeWidth="17" strokeLinecap="round" />
        <path d="M469 305h165v103H469z" fill="#B96A45" />
        <path d="M469 305h165v13H469z" fill="#A85C3D" />
        <rect x="491" y="332" width="34" height="34" rx="7" fill="#F3D08F" />
        <path d="M552 408v-51a21 21 0 0 1 42 0v51h-42Z" fill="#E7B66B" />
        <path d="M573 369c-1-8-12-12-17-3-5 9 3 19 3 19s8-10 14-16Z" fill="#B96A45" />
      </g>

      <g fill="#F5EFE5" opacity="0.7">
        <circle cx="430" cy="82" r="4" />
        <circle cx="460" cy="57" r="2.6" />
        <circle cx="653" cy="93" r="3" />
        <circle cx="617" cy="63" r="2" />
      </g>
    </svg>
  );
}
