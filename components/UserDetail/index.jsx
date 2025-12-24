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
      })
      .catch((error) => {
        console.error("Failed to fetch user:", error);
        this.setState({ error: true, loading: false });
      });
  }

  render() {
    const { user, loading, error } = this.state;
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
      </div>
    );
  }
}

export default UserDetail;
