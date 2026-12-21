import {
  createTheme,
  ThemeProvider as MuiThemeProvider,
} from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import "./checkbox.scss";

// MUI's default icon sizes, scaled by the user's Icon Size setting
// (--icon-scale, see utils/displaySize.js). An sx fontSize still wins.
const ICON_REM = { small: 1.25, medium: 1.5, large: 2.1875 };

const theme = createTheme({
  components: {
    MuiSvgIcon: {
      styleOverrides: {
        root: ({ ownerState }) => {
          const rem = ICON_REM[ownerState.fontSize ?? "medium"];
          return rem
            ? { fontSize: `calc(${rem}rem * var(--icon-scale, 1))` }
            : {};
        },
      },
    },
    MuiCheckbox: {
      defaultProps: {
        icon: <span className="app-checkbox" />,
        checkedIcon: <span className="app-checkbox app-checkbox--checked" />,
        indeterminateIcon: (
          <span className="app-checkbox app-checkbox--indeterminate" />
        ),
      },
    },
    MuiTooltip: {
      defaultProps: {
        arrow: false,
        placement: "right",
      },
      styleOverrides: {
        tooltip: {
          backgroundColor: "var(--palette-primary, #f37925)",
          color: "#ffffff",
          fontFamily: "Poppins, sans-serif",
          fontSize: "0.75rem",
          fontWeight: 600,
          borderRadius: "8px",
          padding: "6px 12px 6px 20px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
          letterSpacing: "0.1px",
          position: "relative",
          "&::before": {
            content: '""',
            position: "absolute",
            left: "-5px",
            top: "50%",
            transform: "translateY(-50%)",
            width: "10px",
            height: "10px",
            borderRadius: "50%",
            backgroundColor: "#ffc936",
          },
        },
      },
    },
  },
});

const MuiTheme = ({ children }) => {
  return (
    <MuiThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </MuiThemeProvider>
  );
};

export default MuiTheme;
