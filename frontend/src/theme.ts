import { alpha, createTheme, responsiveFontSizes } from '@mui/material/styles';

let theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#195c5a',
      light: '#4a8f88',
      dark: '#113d4d',
      contrastText: '#f8f4ec',
    },
    secondary: {
      main: '#bf623f',
      light: '#d98e67',
      dark: '#8f4328',
      contrastText: '#fff7f0',
    },
    success: {
      main: '#34775f',
    },
    info: {
      main: '#2f6f9f',
    },
    warning: {
      main: '#cc8a2d',
    },
    error: {
      main: '#b64f43',
    },
    background: {
      default: '#f3ede2',
      paper: 'rgba(255, 250, 242, 0.82)',
    },
    text: {
      primary: '#14211f',
      secondary: '#5d6661',
    },
    divider: 'rgba(20, 33, 31, 0.1)',
  },
  shape: {
    borderRadius: 4,
  },
  typography: {
    fontFamily: '"Space Grotesk", "Trebuchet MS", sans-serif',
    h1: {
      fontFamily: '"Fraunces", Georgia, serif',
      fontWeight: 700,
      letterSpacing: '-0.04em',
      lineHeight: 0.96,
    },
    h2: {
      fontFamily: '"Fraunces", Georgia, serif',
      fontWeight: 700,
      letterSpacing: '-0.04em',
      lineHeight: 1,
    },
    h3: {
      fontFamily: '"Fraunces", Georgia, serif',
      fontWeight: 700,
      letterSpacing: '-0.03em',
    },
    h4: {
      fontFamily: '"Fraunces", Georgia, serif',
      fontWeight: 700,
      letterSpacing: '-0.03em',
    },
    h5: {
      fontWeight: 700,
      letterSpacing: '-0.02em',
    },
    h6: {
      fontWeight: 700,
      letterSpacing: '-0.02em',
    },
    subtitle1: {
      fontWeight: 600,
    },
    subtitle2: {
      fontWeight: 700,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      fontSize: '0.75rem',
    },
    body1: {
      lineHeight: 1.7,
    },
    body2: {
      lineHeight: 1.65,
    },
    button: {
      fontWeight: 700,
      letterSpacing: '0.04em',
      textTransform: 'none',
    },
    caption: {
      fontFamily: '"IBM Plex Mono", "Courier New", monospace',
      letterSpacing: '0.03em',
    },
    overline: {
      fontFamily: '"IBM Plex Mono", "Courier New", monospace',
      fontWeight: 700,
      letterSpacing: '0.16em',
      textTransform: 'uppercase',
      color: '#5d6661',
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: (themeParam) => ({
        ':root': {
          '--app-bg': '#f3ede2',
          '--app-grid': alpha('#195c5a', 0.08),
          '--app-spot': alpha('#e8bb86', 0.42),
          '--app-spot-alt': alpha('#6fa9a2', 0.24),
          '--app-surface': 'rgba(255, 250, 242, 0.74)',
          '--app-border': alpha('#14211f', 0.12),
          '--app-shadow': '0 30px 80px rgba(22, 33, 31, 0.12)',
        },
        html: {
          minHeight: '100%',
          backgroundColor: '#f3ede2',
        },
        body: {
          minHeight: '100%',
          backgroundColor: '#f3ede2',
          backgroundImage: `
            radial-gradient(circle at 12% 18%, var(--app-spot) 0%, transparent 28%),
            radial-gradient(circle at 86% 14%, var(--app-spot-alt) 0%, transparent 22%),
            linear-gradient(135deg, rgba(255, 250, 242, 0.94), rgba(244, 237, 226, 0.98)),
            linear-gradient(var(--app-grid) 1px, transparent 1px),
            linear-gradient(90deg, var(--app-grid) 1px, transparent 1px)
          `,
          backgroundSize: 'auto, auto, auto, 28px 28px, 28px 28px',
          color: themeParam.palette.text.primary,
        },
        '#root': {
          minHeight: '100vh',
        },
        '*': {
          boxSizing: 'border-box',
        },
        '*::-webkit-scrollbar': {
          width: '10px',
          height: '10px',
        },
        '*::-webkit-scrollbar-thumb': {
          background: alpha('#195c5a', 0.22),
          borderRadius: '999px',
        },
        '*::-webkit-scrollbar-track': {
          background: alpha('#fffaf2', 0.35),
        },
        '::selection': {
          backgroundColor: alpha(themeParam.palette.secondary.main, 0.24),
        },
        '@keyframes riseIn': {
          from: {
            opacity: 0,
            transform: 'translateY(24px)',
          },
          to: {
            opacity: 1,
            transform: 'translateY(0)',
          },
        },
        '@keyframes floatField': {
          '0%': {
            transform: 'translate3d(0, 0, 0)',
          },
          '50%': {
            transform: 'translate3d(0, -10px, 0)',
          },
          '100%': {
            transform: 'translate3d(0, 0, 0)',
          },
        },
        '@keyframes pulseRing': {
          '0%': {
            boxShadow: `0 0 0 0 ${alpha(themeParam.palette.secondary.main, 0.32)}`,
          },
          '70%': {
            boxShadow: `0 0 0 18px ${alpha(themeParam.palette.secondary.main, 0)}`,
          },
          '100%': {
            boxShadow: `0 0 0 0 ${alpha(themeParam.palette.secondary.main, 0)}`,
          },
        },
      }),
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: 'var(--app-surface)',
          backdropFilter: 'blur(20px)',
          border: '1px solid var(--app-border)',
          boxShadow: '0 18px 44px rgba(22, 33, 31, 0.08)',
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: 'var(--app-surface)',
          border: '1px solid var(--app-border)',
          boxShadow: 'var(--app-shadow)',
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 10,
          paddingInline: 20,
          minHeight: 48,
        },
        containedPrimary: {
          boxShadow: `0 18px 30px ${alpha('#195c5a', 0.18)}`,
        },
        outlined: {
          borderWidth: 1.5,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          fontWeight: 700,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          backgroundColor: alpha('#fffaf2', 0.7),
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: alpha('#195c5a', 0.4),
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderWidth: 1.5,
          },
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: {
          height: 3,
          borderRadius: 3,
          backgroundColor: '#bf623f',
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          minHeight: 58,
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'none',
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 10,
        },
      },
    },
  },
});

theme = responsiveFontSizes(theme);

export default theme;
