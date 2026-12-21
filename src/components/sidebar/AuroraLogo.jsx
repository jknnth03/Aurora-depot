// The Aurora logo drawn inline, so its colors can follow the chosen palette
// (--logo-main and --logo-accent, set by applyPalette). Other props, such
// as the ref and hover events from a Tooltip, go to the svg; role and
// aria-label can be overridden (the sidebar makes it a button).
const AuroraLogo = (props) => (
  <svg
    role="img"
    aria-label="Aurora"
    {...props}
    viewBox="0 0 590.63 614.66"
    xmlns="http://www.w3.org/2000/svg">
    <path
      fill="var(--logo-main, #ffc936)"
      d="M428.9,230.64l24.41,48.45h0l4.2,8.34,14.77,29.34L585.7,541.89a46,46,0,0,1-20.33,61.77h0A46,46,0,0,1,503.5,583.3L397.53,373,91.35,603.2a57,57,0,0,1-59.95,5.36h0A57,57,0,0,1,6.11,532L205.8,135.44,144.47,438.22,428.9,230.64"
    />
    <path
      fill="var(--logo-accent, #f37925)"
      d="M332,179,277.51,0l-86,369.1v0L411.8,206.31Zm-49.54-36.79,20.44,65.14,31.78,10.88-85.07,62.86Z"
    />
  </svg>
);

export default AuroraLogo;
