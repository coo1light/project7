import React from "react";
import {
  Button,
  Card,
  CardContent,
  CardMedia,
  Typography,
} from "@mui/material";
import { Link } from "react-router-dom";
import axios from "axios";

function formatDate(dateString) {
  return new Date(dateString).toLocaleString();
}

function activityLabel(type) {
  switch (type) {
    case "PHOTO_UPLOAD":
      return "Photo Upload";
    case "NEW_COMMENT":
      return "New Comment";
    case "REGISTER":
      return "User registering";
    case "LOGIN":
      return "User logging in";
    case "LOGOUT":
      return "User logging out";
    case "PHOTO_LIKE":
      return "Photo like";
    case "PHOTO_UNLIKE":
      return "Photo unlike";
    case "PHOTO_FAVORITE":
      return "Photo favorite";
    case "PHOTO_UNFAVORITE":
      return "Photo unfavorite";
    case "PHOTO_DELETE":
      return "Photo deleted";
    case "COMMENT_DELETE":
      return "Comment deleted";
    case "PHOTO_TAG":
      return "Photo tag";
    case "USER_DELETE":
      return "User deleted";
    default:
      return type;
  }
}

class Activities extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      activities: [],
      loading: true,
      error: false,
    };
  }

  componentDidMount() {
    this.fetchActivities();
  }

  fetchActivities = () => {
    this.setState({ loading: true, error: false });
    axios
      .get("/activities")
      .then((res) => {
        this.setState({ activities: Array.isArray(res.data) ? res.data : [], loading: false });
      })
      .catch((err) => {
        console.error("Failed to fetch activities:", err);
        this.setState({ error: true, loading: false, activities: [] });
      });
  };

  render() {
    const { activities, loading, error } = this.state;

    return (
      <div>
        <Typography variant="h4" gutterBottom>
          Activities
        </Typography>
        <Button variant="contained" onClick={this.fetchActivities} style={{ marginBottom: 12 }}>
          Refresh
        </Button>

        {loading ? <Typography>Loading...</Typography> : null}
        {error ? <Typography>Failed to load activities.</Typography> : null}

        {!loading && !error && activities.length === 0 ? (
          <Typography>No activities yet.</Typography>
        ) : null}

        {activities.map((a) => (
          <Card key={a._id} style={{ marginBottom: 16 }}>
            {a.photo && a.photo.file_name ? (
              <CardMedia
                component="img"
                height="160"
                image={`/images/${a.photo.file_name}`}
                alt="activity photo"
              />
            ) : null}
            <CardContent>
              <Typography variant="body2" color="text.secondary">
                {formatDate(a.date_time)}
              </Typography>
              <Typography variant="body1">
                {a.user ? (
                  <Link to={`/users/${a.user._id}`}>{`${a.user.first_name} ${a.user.last_name}`}</Link>
                ) : (
                  "Unknown user"
                )}{" "}
                - {activityLabel(a.type)}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }
}

export default Activities;
