import React from "react";
import ReactDOM from "react-dom";
import { Grid, Paper } from "@mui/material";
import { HashRouter, Route, Switch, Redirect, withRouter } from "react-router-dom";

import "./styles/main.css";
import TopBar from "./components/TopBar";
import UserDetail from "./components/UserDetail";
import UserList from "./components/UserList";
import UserPhotos from "./components/UserPhotos";
import LoginRegister from "./components/LoginRegister";
import Activities from "./components/Activities";
import Favorites from "./components/Favorites";
import ErrorBoundary from "./components/ErrorBoundary";
import axios from "axios";

const TopBarWithRouter = withRouter(TopBar);

class PhotoShare extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      loggedInUser: null,
      refreshPhotosToken: 0,
    };
  }

  componentDidMount() {
    // Restore session after full page refresh.
    axios
      .get("/admin/session")
      .then((res) => {
        this.setState({ loggedInUser: res.data });
      })
      .catch(() => {
        // Not logged in or session expired.
        this.setState({ loggedInUser: null });
      });
  }

  handleLogin = (user) => {
    this.setState({ loggedInUser: user });
  };

  handleLogout = () => {
    this.setState({ loggedInUser: null });
  };

  handlePhotoUploaded = () => {
    this.setState((prev) => ({ refreshPhotosToken: prev.refreshPhotosToken + 1 }));
  };

  render() {
    const { loggedInUser, refreshPhotosToken } = this.state;
    return (
      <HashRouter>
        <div>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TopBarWithRouter
                loggedInUser={loggedInUser}
                onLogout={this.handleLogout}
                onPhotoUploaded={this.handlePhotoUploaded}
              />
            </Grid>
            <div className="cs142-main-topbar-buffer" />
            <Grid item sm={3}>
              <Paper className="cs142-main-grid-item">
                <UserList loggedInUser={loggedInUser} />
              </Paper>
            </Grid>
            <Grid item sm={9}>
              <Paper className="cs142-main-grid-item">
                <ErrorBoundary>
                  <Switch>
                    <Route
                      exact
                      path="/"
                      render={() => {
                        if (loggedInUser) {
                          return <Redirect to={`/users/${loggedInUser._id}`} />;
                        }
                        return <Redirect to="/login-register" />;
                      }}
                    />
                    <Route
                      path="/login-register"
                      render={(props) => (
                        <LoginRegister {...props} onLogin={this.handleLogin} />
                      )}
                    />
                    <Route
                      path="/users/:userId"
                      render={(props) => {
                        if (loggedInUser) {
                          return <UserDetail {...props} loggedInUser={loggedInUser} onLogout={this.handleLogout} />;
                        }
                        return <Redirect to="/login-register" />;
                      }}
                    />
                    <Route
                      path="/photos/:userId"
                      render={(props) => {
                        if (loggedInUser) {
                          return (
                            <UserPhotos
                              {...props}
                              refreshPhotosToken={refreshPhotosToken}
                              loggedInUser={loggedInUser}
                            />
                          );
                        }
                        return <Redirect to="/login-register" />;
                      }}
                    />
                    <Route
                      path="/activities"
                      render={() => {
                        if (loggedInUser) {
                          return <Activities />;
                        }
                        return <Redirect to="/login-register" />;
                      }}
                    />
                    <Route
                      path="/favorites"
                      render={() => {
                        if (loggedInUser) {
                          return <Favorites />;
                        }
                        return <Redirect to="/login-register" />;
                      }}
                    />
                    <Route
                      path="/users"
                      render={() => {
                        if (loggedInUser) {
                          return <Redirect to={`/users/${loggedInUser._id}`} />;
                        }
                        return <Redirect to="/login-register" />;
                      }}
                    />
                    <Route
                      render={() => {
                        if (loggedInUser) {
                          return <Redirect to={`/users/${loggedInUser._id}`} />;
                        }
                        return <Redirect to="/login-register" />;
                      }}
                    />
                  </Switch>
                </ErrorBoundary>
              </Paper>
            </Grid>
          </Grid>
        </div>
      </HashRouter>
    );
  }
}
/*第一个参数是组件，第二个是放在哪 DOM元素 */
ReactDOM.render(<PhotoShare />, document.getElementById("photoshareapp")); 
