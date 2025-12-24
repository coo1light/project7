import React from "react";
import { Typography, Button } from "@mui/material";
import { Link } from "react-router-dom";
import axios from "axios";

import "./styles.css";

/**
 * Define UserDetail, a React component of CS142 Project 5.
 */
class UserDetail extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      user: null,
      loading: true,
      error: false,
      usage: null,
      mentions: [],
    };
  }

  componentDidMount() {
    this.fetchUser();
  } /** 只在挂载时才会加载 */

  componentDidUpdate(prevProps) {
    if (prevProps.match.params.userId !== this.props.match.params.userId) {
      this.setState({ loading: true, error: false });
      this.fetchUser();
    }
  }

  fetchUser() {
    const userId = this.props.match.params.userId;
    axios
      .get(`/user/${userId}`)
      .then((response) => {
        this.setState({ user: response.data, loading: false });
        this.fetchUsageAndMentions(userId);
      })
      .catch((error) => {
        console.error("Failed to fetch user:", error);
        this.setState({ error: true, loading: false });
      });
  }

  fetchUsageAndMentions(userId) {
    axios
      .get(`/user/usage/${userId}`)
      .then((res) => this.setState({ usage: res.data }))
      .catch((err) => {
        console.error("Failed to fetch usage:", err);
        this.setState({ usage: null });
      });

    axios
      .get(`/photosMentioningUser/${userId}`)
      .then((res) => this.setState({ mentions: Array.isArray(res.data) ? res.data : [] }))
      .catch((err) => {
        console.error("Failed to fetch mentions list:", err);
        this.setState({ mentions: [] });
      });
  }

  handleDeleteAccount = () => {
    const ok = window.confirm("Delete your account permanently? This cannot be undone.");
    if (!ok) {
      return;
    }
    axios
      .delete("/user/me")
      .then(() => {
        if (this.props.onLogout) {
          this.props.onLogout();
        }
        this.props.history.push("/login-register");
      })
      .catch((err) => {
        console.error("Failed to delete user:", err);
        if (this.props.onLogout) {
          this.props.onLogout();
        }
        this.props.history.push("/login-register");
      });
  };

  render() {
    const { user, loading, error, usage, mentions } = this.state;
    if (loading) {
      return <Typography variant="body1">Loading user details...</Typography>;
    }
    if (error) {
      return <Typography variant="body1">Failed to load user details. Please try again.</Typography>;
    }
    return (
      <div>
        <Typography variant="h4" gutterBottom>
          {user.first_name} {user.last_name}
        </Typography>
        <Typography variant="body1" paragraph>
          <strong>Location:</strong> {user.location}
        </Typography>
        <Typography variant="body1" paragraph>
          <strong>Description:</strong> {user.description}
        </Typography>
        <Typography variant="body1" paragraph>
          <strong>Occupation:</strong> {user.occupation}
        </Typography>
        <Link to={`/photos/${user._id}`}>
          <Button variant="contained">
            View Photos
          </Button>
        </Link>

        <div style={{ marginTop: 18 }}>
          <Typography variant="h6" gutterBottom>
            Usage
          </Typography>
          {usage && usage.mostRecentPhoto ? (
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <Link to={`/photos/${user._id}?photo=${usage.mostRecentPhoto._id}`}>
                <img
                  src={`/images/${usage.mostRecentPhoto.file_name}`}
                  alt="recent"
                  style={{ width: 64, height: 64, objectFit: "cover" }}
                />
              </Link>
              <Typography variant="body2" color="text.secondary">
                Most recent: {new Date(usage.mostRecentPhoto.date_time).toLocaleString()}
              </Typography>
            </div>
          ) : (
            <Typography variant="body2" color="text.secondary">No photos.</Typography>
          )}

          {usage && usage.mostCommentedPhoto ? (
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Link to={`/photos/${user._id}?photo=${usage.mostCommentedPhoto._id}`}>
                <img
                  src={`/images/${usage.mostCommentedPhoto.file_name}`}
                  alt="most commented"
                  style={{ width: 64, height: 64, objectFit: "cover" }}
                />
              </Link>
              <Typography variant="body2" color="text.secondary">
                Most comments: {usage.mostCommentedPhoto.commentsCount}
              </Typography>
            </div>
          ) : null}
        </div>

        <div style={{ marginTop: 18 }}>
          <Typography variant="h6" gutterBottom>
            Photos that @mention this user
          </Typography>
          {mentions.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No @mentions.
            </Typography>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {mentions.map((m) => (
                <div key={m.photo._id} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <Link to={`/photos/${m.owner._id}?photo=${m.photo._id}`}>
                    <img
                      src={`/images/${m.photo.file_name}`}
                      alt="mention"
                      style={{ width: 64, height: 64, objectFit: "cover" }}
                    />
                  </Link>
                  <div>
                    <Typography variant="body2">
                      Owner: <Link to={`/users/${m.owner._id}`}>{m.owner.first_name} {m.owner.last_name}</Link>
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Photo date: {new Date(m.photo.date_time).toLocaleString()}
                    </Typography>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {this.props.loggedInUser && this.props.loggedInUser._id === user._id ? (
          <div style={{ marginTop: 18 }}>
            <Button color="error" variant="outlined" onClick={this.handleDeleteAccount}>
              Delete My Account
            </Button>
          </div>
        ) : null}
      </div>
    );
  }
}

export default UserDetail;
