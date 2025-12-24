import React from "react";
import {
  Divider,
  List,
  ListItem,
  ListItemText,
  Typography,
} from "@mui/material";
import { Link } from "react-router-dom";
import axios from "axios";

import "./styles.css";

/**
 * Define UserList, a React component of CS142 Project 5.
 */
class UserList extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      users: [],
      lastByUserId: {},
      newByUserId: {},
    };
    this.pollTimer = null;
  }

  componentDidMount() {
    this.fetchUsersIfLoggedIn();
  }

  componentDidUpdate(prevProps) {
    if (prevProps.loggedInUser !== this.props.loggedInUser) {
      this.fetchUsersIfLoggedIn();
    }
  }

  componentWillUnmount() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  fetchUsersIfLoggedIn() {
    if (!this.props.loggedInUser) {
      this.setState({ users: [], lastByUserId: {}, newByUserId: {} });
      if (this.pollTimer) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
      return;
    }
    axios
      .get("/user/list")
      .then((response) => {
        this.setState({ users: response.data });
        this.fetchLastActivities();
        if (!this.pollTimer) {
          this.pollTimer = setInterval(this.fetchLastActivities, 5000);
        }
      })
      .catch((error) => {
        console.error("Failed to fetch users:", error);
        this.setState({ users: [], lastByUserId: {}, newByUserId: {} });
      });
  }

  fetchLastActivities = () => {
    axios
      .get("/activities/lastByUser")
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        const lastByUserId = {};
        list.forEach((row) => {
          if (row && row.user && row.user._id && row.activity) {
            lastByUserId[row.user._id] = row.activity;
          }
        });

        const seen = {};
        try {
          const raw = window.localStorage.getItem("cs142_lastSeenActivityByUser");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") {
              Object.assign(seen, parsed);
            }
          }
        } catch (e) {
          // ignore
        }

        const newByUserId = {};
        Object.keys(lastByUserId).forEach((userId) => {
          const a = lastByUserId[userId];
          const lastSeen = seen[userId];
          const current = a && a.date_time ? new Date(a.date_time).valueOf() : 0;
          const seenVal = lastSeen ? new Date(lastSeen).valueOf() : 0;
          newByUserId[userId] = current > seenVal;
        });

        this.setState({ lastByUserId, newByUserId });
      })
      .catch((err) => {
        console.error("Failed to fetch last activities:", err);
      });
  };

  markSeen = (userId) => {
    const activity = this.state.lastByUserId[userId];
    if (!activity || !activity.date_time) {
      return;
    }
    const seen = {};
    try {
      const raw = window.localStorage.getItem("cs142_lastSeenActivityByUser");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          Object.assign(seen, parsed);
        }
      }
    } catch (e) {
      // ignore
    }

    seen[userId] = activity.date_time;
    try {
      window.localStorage.setItem("cs142_lastSeenActivityByUser", JSON.stringify(seen));
    } catch (e) {
      // ignore
    }

    this.setState((prev) => ({ newByUserId: { ...prev.newByUserId, [userId]: false } }));
  };

  renderActivitySummary(activity) {
    if (!activity) {
      return <Typography variant="caption">No activity</Typography>;
    }

    const time = activity.date_time ? new Date(activity.date_time).toLocaleString() : "";
    const label = activity.type || "";
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {activity.photo && activity.photo.file_name ? (
          <img
            src={`/images/${activity.photo.file_name}`}
            alt="thumb"
            style={{ width: 28, height: 28, objectFit: "cover" }}
          />
        ) : null}
        <Typography variant="caption" color="text.secondary">
          {label}{time ? ` - ${time}` : ""}
        </Typography>
      </div>
    );
  }

  render() {
    const { users, lastByUserId, newByUserId } = this.state;
    return (
      <div>
        <Typography variant="h6" gutterBottom>
          User List
        </Typography>
        {!this.props.loggedInUser ? (
          <Typography variant="body2">Please login.</Typography>
        ) : null}
        <List component="nav">
          {users.map((user) => (
            <div key={user._id}>
              <ListItem
                button
                component={Link}
                to={`/users/${user._id}`}
                onClick={() => this.markSeen(user._id)}
              >
                <ListItemText
                  primary={`${user.first_name} ${user.last_name}${newByUserId[user._id] ? " (new)" : ""}`}
                  secondary={this.renderActivitySummary(lastByUserId[user._id])}
                />
              </ListItem>
              <Divider />
            </div>
          ))}
        </List>
      </div>
    );
  }
}

export default UserList;
