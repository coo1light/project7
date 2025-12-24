import React from "react";
import { Button, Typography } from "@mui/material";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    // Keep app alive; log for debugging.
    // eslint-disable-next-line no-console
    console.error("UI crashed:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 16 }}>
          <Typography variant="h6" gutterBottom>
            Something went wrong.
          </Typography>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            The page hit an unexpected error. Reloading usually fixes it.
          </Typography>
          <Button variant="contained" onClick={this.handleReload}>
            Reload
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
