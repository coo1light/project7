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
    };
  }

  componentDidMount() {
    this.fetchUsersIfLoggedIn();
  }

  componentDidUpdate(prevProps) {
    if (prevProps.loggedInUser !== this.props.loggedInUser) {
      this.fetchUsersIfLoggedIn();
    }
  }

  fetchUsersIfLoggedIn() {
    if (!this.props.loggedInUser) {
      this.setState({ users: [] });
      return;
    }
    axios
      .get("/user/list")
      .then((response) => {
        this.setState({ users: response.data });
      })
      .catch((error) => {
        console.error("Failed to fetch users:", error);
        this.setState({ users: [] });
      });
  }

  render() {
    const { users } = this.state;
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
              <ListItem button component={Link} to={`/users/${user._id}`}>
                <ListItemText primary={`${user.first_name} ${user.last_name}`} />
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
