import React from "react";
import {
  Button,
  Divider,
  TextField,
  Typography,
} from "@mui/material";
import axios from "axios";
import { withRouter } from "react-router-dom";

import "./styles.css";

class LoginRegister extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      login_name: "",
      password: "",
      loginError: "",

      reg_login_name: "",
      reg_password: "",
      reg_password2: "",
      reg_first_name: "",
      reg_last_name: "",
      reg_location: "",
      reg_description: "",
      reg_occupation: "",
      registerError: "",
      registerSuccess: "",
    };
  }

  handleLogin = () => {
    const { login_name: loginName, password } = this.state;
    this.setState({ loginError: "" });

    axios
      .post("/admin/login", { login_name: loginName, password })
      .then((res) => {
        if (this.props.onLogin) {
          this.props.onLogin(res.data);
        }
        this.props.history.push(`/users/${res.data._id}`);
      })
      .catch((err) => {
        const msg =
          (err.response && err.response.data) ||
          "Login failed. Please try again.";
        this.setState({ loginError: String(msg) });
      });
  };

  handleRegister = () => {
    const {
      reg_login_name,
      reg_password,
      reg_password2,
      reg_first_name,
      reg_last_name,
      reg_location,
      reg_description,
      reg_occupation,
    } = this.state;

    this.setState({ registerError: "", registerSuccess: "" });

    if (reg_password !== reg_password2) {
      this.setState({ registerError: "Passwords do not match." });
      return;
    }

    axios
      .post("/user", {
        login_name: reg_login_name,
        password: reg_password,
        first_name: reg_first_name,
        last_name: reg_last_name,
        location: reg_location,
        description: reg_description,
        occupation: reg_occupation,
      })
      .then(() => {
        this.setState({
          reg_login_name: "",
          reg_password: "",
          reg_password2: "",
          reg_first_name: "",
          reg_last_name: "",
          reg_location: "",
          reg_description: "",
          reg_occupation: "",
          registerSuccess: "Registration successful. You can now log in.",
        });
      })
      .catch((err) => {
        const msg =
          (err.response && err.response.data) ||
          "Registration failed. Please try again.";
        this.setState({ registerError: String(msg) });
      });
  };

  render() {
    return (
      <div className="cs142-loginregister">
        <Typography variant="h5" gutterBottom>
          Please Login
        </Typography>

        <div className="cs142-loginregister-section">
          <TextField
            label="Login Name"
            value={this.state.login_name}
            onChange={(e) => this.setState({ login_name: e.target.value })}
            fullWidth
            margin="dense"
          />
          <TextField
            label="Password"
            type="password"
            value={this.state.password}
            onChange={(e) => this.setState({ password: e.target.value })}
            fullWidth
            margin="dense"
          />
          {this.state.loginError ? (
            <Typography className="cs142-loginregister-error" variant="body2">
              {this.state.loginError}
            </Typography>
          ) : null}
          <Button variant="contained" onClick={this.handleLogin}>
            Login
          </Button>
        </div>

        <Divider className="cs142-loginregister-divider" />

        <Typography variant="h6" gutterBottom>
          Register
        </Typography>

        <div className="cs142-loginregister-section">
          <TextField
            label="Login Name"
            value={this.state.reg_login_name}
            onChange={(e) => this.setState({ reg_login_name: e.target.value })}
            fullWidth
            margin="dense"
          />
          <TextField
            label="Password"
            type="password"
            value={this.state.reg_password}
            onChange={(e) => this.setState({ reg_password: e.target.value })}
            fullWidth
            margin="dense"
          />
          <TextField
            label="Re-enter Password"
            type="password"
            value={this.state.reg_password2}
            onChange={(e) => this.setState({ reg_password2: e.target.value })}
            fullWidth
            margin="dense"
          />
          <TextField
            label="First Name"
            value={this.state.reg_first_name}
            onChange={(e) => this.setState({ reg_first_name: e.target.value })}
            fullWidth
            margin="dense"
          />
          <TextField
            label="Last Name"
            value={this.state.reg_last_name}
            onChange={(e) => this.setState({ reg_last_name: e.target.value })}
            fullWidth
            margin="dense"
          />
          <TextField
            label="Location"
            value={this.state.reg_location}
            onChange={(e) => this.setState({ reg_location: e.target.value })}
            fullWidth
            margin="dense"
          />
          <TextField
            label="Description"
            value={this.state.reg_description}
            onChange={(e) => this.setState({ reg_description: e.target.value })}
            fullWidth
            margin="dense"
          />
          <TextField
            label="Occupation"
            value={this.state.reg_occupation}
            onChange={(e) => this.setState({ reg_occupation: e.target.value })}
            fullWidth
            margin="dense"
          />

          {this.state.registerError ? (
            <Typography className="cs142-loginregister-error" variant="body2">
              {this.state.registerError}
            </Typography>
          ) : null}
          {this.state.registerSuccess ? (
            <Typography className="cs142-loginregister-success" variant="body2">
              {this.state.registerSuccess}
            </Typography>
          ) : null}

          <Button variant="contained" onClick={this.handleRegister}>
            Register Me
          </Button>
        </div>
      </div>
    );
  }
}

export default withRouter(LoginRegister);
