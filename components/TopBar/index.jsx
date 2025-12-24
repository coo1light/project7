import React from "react";
import {
  AppBar,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Switch,
  Toolbar,
  Typography,
  Checkbox,
} from "@mui/material";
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
      uploadDialogOpen: false,
      uploadFile: null,
      visibilityEnabled: false,
      users: [],
      sharingSelected: {},
    };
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
    } else if (pathname.startsWith('/activities')) {
      this.setState({ context: 'Activities' });
    } else if (pathname.startsWith('/favorites')) {
      this.setState({ context: 'Favorites' });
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
    this.openUploadDialog();
  };

  openUploadDialog = () => {
    this.setState({
      uploadDialogOpen: true,
      uploadFile: null,
      visibilityEnabled: false,
      users: [],
      sharingSelected: {},
    });

    axios
      .get("/user/list")
      .then((res) => {
        const users = Array.isArray(res.data) ? res.data : [];
        this.setState({ users });
      })
      .catch((err) => {
        console.error("Failed to load users for sharing list:", err);
        this.setState({ users: [] });
      });
  };

  closeUploadDialog = () => {
    this.setState({ uploadDialogOpen: false, uploadFile: null });
  };

  handleUploadSubmit = () => {
    const { uploadFile, visibilityEnabled, sharingSelected } = this.state;
    if (!uploadFile) {
      this.setState({ status: "Please choose a file" });
      return;
    }

    const domForm = new FormData();
    domForm.append("uploadedphoto", uploadFile);

    if (visibilityEnabled) {
      const selectedIds = Object.keys(sharingSelected).filter((id) => sharingSelected[id]);
      domForm.append("sharing_list_specified", "true");
      domForm.append("sharing_list", JSON.stringify(selectedIds));
    } else {
      domForm.append("sharing_list_specified", "false");
    }

    axios
      .post("/photos/new", domForm)
      .then(() => {
        this.setState({ status: "Photo uploaded", uploadDialogOpen: false });
        if (this.props.onPhotoUploaded) {
          this.props.onPhotoUploaded();
        }
      })
      .catch((error) => {
        console.error("Photo upload failed:", error);
        this.setState({ status: "Upload failed" });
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
              <Button color="inherit" onClick={() => this.props.history.push("/activities")}
                style={{ marginLeft: 8 }}>
                Activities
              </Button>
              <Button color="inherit" onClick={() => this.props.history.push("/favorites")}
                style={{ marginLeft: 8 }}>
                Favorites
              </Button>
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

        <Dialog open={this.state.uploadDialogOpen} onClose={this.closeUploadDialog} maxWidth="sm" fullWidth>
          <DialogTitle>Upload Photo</DialogTitle>
          <DialogContent>
            <div style={{ marginBottom: 12 }}>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files && e.target.files[0];
                  this.setState({ uploadFile: file || null });
                }}
              />
            </div>

            <FormControlLabel
              control={
                <Switch
                  checked={this.state.visibilityEnabled}
                  onChange={(e) => this.setState({ visibilityEnabled: e.target.checked })}
                />
              }
              label="Limit visibility (sharing list)"
            />

            {this.state.visibilityEnabled ? (
              <div style={{ marginTop: 8 }}>
                <Typography variant="body2" color="text.secondary" style={{ marginBottom: 8 }}>
                  Select users who can see this photo (empty list means only you).
                </Typography>
                <div style={{ maxHeight: 220, overflow: "auto", border: "1px solid", padding: 8 }}>
                  {this.state.users.map((u) => (
                    <FormControlLabel
                      key={u._id}
                      control={
                        <Checkbox
                          checked={Boolean(this.state.sharingSelected[u._id])}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            this.setState((prev) => ({
                              sharingSelected: { ...prev.sharingSelected, [u._id]: checked },
                            }));
                          }}
                        />
                      }
                      label={`${u.first_name} ${u.last_name}`}
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </DialogContent>
          <DialogActions>
            <Button onClick={this.closeUploadDialog}>Cancel</Button>
            <Button variant="contained" onClick={this.handleUploadSubmit}>Upload</Button>
          </DialogActions>
        </Dialog>
      </AppBar>
    );
  }
}

export default TopBar;
