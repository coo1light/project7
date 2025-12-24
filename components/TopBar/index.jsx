import React from "react";
import { AppBar, Button, Toolbar, Typography } from "@mui/material";
import axios from "axios";

import "./styles.css";

/**
 * Define TopBar, a React component of CS142 Project 5.
 */
class TopBar extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      context: "",
      version: "",
      status: "",
    };
    this.uploadInput = null;
  }

  componentDidMount() {
    this.fetchVersion();
    this.updateContext();
  }

  componentDidUpdate(prevProps) {
    if (
      prevProps.location.pathname !== this.props.location.pathname ||
      prevProps.loggedInUser !== this.props.loggedInUser
    ) {
      this.updateContext();
    }
  }

  fetchVersion() {
    axios
      .get("/test/info")
      .then((response) => {
        const version = response.data && response.data.version ? response.data.version : "";
        this.setState({ version });
      })
      .catch((error) => {
        console.error("Failed to fetch version:", error);
      });
  }

  updateContext() {
    const { pathname } = this.props.location;
    if (!this.props.loggedInUser) {
      this.setState({ context: "Please Login" });
      return;
    }

    if (pathname.startsWith('/users/')) {
      const userId = pathname.split('/')[2];
      if (userId) {
        axios
          .get(`/user/${userId}`)
          .then((response) => {
            const user = response.data;
            this.setState({ context: `${user.first_name} ${user.last_name}` });
          })
          .catch((error) => {
            console.error("Failed to fetch user:", error);
          });
      }
    } else if (pathname.startsWith('/photos/')) {
      const userId = pathname.split('/')[2];
      if (userId) {
        axios
          .get(`/user/${userId}`)
          .then((response) => {
            const user = response.data;
            this.setState({ context: `Photos of ${user.first_name} ${user.last_name}` });
          })
          .catch((error) => {
            console.error("Failed to fetch user:", error);
          });
      }
    } else if (pathname === '/users') {
      this.setState({ context: 'User List' });
    } else {
      this.setState({ context: 'PhotoShare App' });
    }
  }

  handleLogout = () => {
    axios
      .post("/admin/logout", {})
      .then(() => {
        this.setState({ status: "" });
        if (this.props.onLogout) {
          this.props.onLogout();
        }
        this.props.history.push("/login-register");
      })
      .catch((error) => {
        console.error("Logout failed:", error);
        if (this.props.onLogout) {
          this.props.onLogout();
        }
        this.props.history.push("/login-register");
      });
  };

  handleAddPhotoClick = () => {
    if (this.uploadInput) {
      this.uploadInput.click();
    }
  };

  handleFileSelected = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) {
      return;
    }

    const domForm = new FormData();
    domForm.append("uploadedphoto", file);

    axios
      .post("/photos/new", domForm)
      .then(() => {
        this.setState({ status: "Photo uploaded" });
        if (this.props.onPhotoUploaded) {
          this.props.onPhotoUploaded();
        }
      })
      .catch((error) => {
        console.error("Photo upload failed:", error);
        this.setState({ status: "Upload failed" });
      })
      .finally(() => {
        if (this.uploadInput) {
          this.uploadInput.value = "";
        }
      });
  };

  render() {
    const loggedInUser = this.props.loggedInUser;
    return (
      <AppBar className="cs142-topbar-appBar" position="absolute">
        <Toolbar>
          <Typography variant="h6" color="inherit" style={{ flexGrow: 1 }}>
            Sunny - Version {this.state.version}
          </Typography>
          <Typography variant="h6" color="inherit">
            {this.state.context}
          </Typography>

          {loggedInUser ? (
            <>
              <Typography variant="body1" color="inherit" style={{ marginLeft: 16 }}>
                Hi {loggedInUser.first_name}
              </Typography>
              <input
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                ref={(domFileRef) => {
                  this.uploadInput = domFileRef;
                }}
                onChange={this.handleFileSelected}
              />
              <Button color="inherit" onClick={this.handleAddPhotoClick}>
                Add Photo
              </Button>
              <Button color="inherit" onClick={this.handleLogout}>
                Logout
              </Button>
            </>
          ) : null}

          {this.state.status ? (
            <Typography variant="body2" color="inherit" style={{ marginLeft: 12 }}>
              {this.state.status}
            </Typography>
          ) : null}
        </Toolbar>
      </AppBar>
    );
  }
}

export default TopBar;
