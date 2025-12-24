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

const TopBarWithRouter = withRouter(TopBar);

class PhotoShare extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      loggedInUser: null,
      refreshPhotosToken: 0,
    };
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
                        return <UserDetail {...props} />;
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
