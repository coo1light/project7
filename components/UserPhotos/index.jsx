import React from "react";
import {
  Typography,
  Card,
  CardMedia,
  CardContent,
  List,
  ListItem,
  ListItemText,
  Divider,
  Button,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
} from "@mui/material";
import { Link } from "react-router-dom";
import axios from "axios";
import { MentionsInput, Mention } from "react-mentions";

import "./styles.css";

function formatDate(dateString) {
  return new Date(dateString).toLocaleString();
}

/**
 * Define UserPhotos, a React component of CS142 Project 5.
 */
class UserPhotos extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      photos: [],
      loading: true,
      error: false,
      commentTextByPhotoId: {},
      commentMentionsByPhotoId: {},
      extrasByPhotoId: {},
      users: [],
      taggingByPhotoId: {},
    };

    this.photoCardRefs = {};
  }

  componentDidMount() {
    this.fetchUsers();
    this.fetchPhotos();
  }

  componentDidUpdate(prevProps) {
    if (prevProps.match.params.userId !== this.props.match.params.userId) {
      this.setState({ loading: true, error: false });
      this.fetchPhotos();
    }

    if (prevProps.refreshPhotosToken !== this.props.refreshPhotosToken) {
      this.fetchPhotos();
    }
  }

  fetchUsers() {
    axios
      .get("/user/list")
      .then((res) => {
        this.setState({ users: Array.isArray(res.data) ? res.data : [] });
      })
      .catch((err) => {
        console.error("Failed to fetch users:", err);
        this.setState({ users: [] });
      });
  }

  scrollToQueryPhotoIfAny() {
    const search = this.props.location && this.props.location.search ? this.props.location.search : "";
    if (!search) {
      return;
    }
    const params = new URLSearchParams(search);
    const photoId = params.get("photo");
    if (!photoId) {
      return;
    }
    const el = this.photoCardRefs[photoId];
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  fetchPhotos() {
    const userId = this.props.match.params.userId;
    Promise.all([axios.get(`/photosOfUser/${userId}`), axios.get(`/photosExtraOfUser/${userId}`)])
      .then(([baseRes, extraRes]) => {
        const photos = Array.isArray(baseRes.data) ? baseRes.data : [];
        const extras = Array.isArray(extraRes.data) ? extraRes.data : [];
        const extrasByPhotoId = {};
        extras.forEach((e) => {
          if (e && e._id) {
            extrasByPhotoId[e._id] = e;
          }
        });
        this.setState({ photos, extrasByPhotoId, loading: false }, () => this.scrollToQueryPhotoIfAny());
      })
      .catch((error) => {
        console.error("Failed to fetch photos:", error);
        this.setState({ error: true, loading: false });
      });
  }

  handleAddComment = (photoId) => {
    const text = (this.state.commentTextByPhotoId[photoId] || "").trim();
    if (!text) {
      return;
    }
    const mentions = this.state.commentMentionsByPhotoId[photoId] || [];
    axios
      .post(`/commentsOfPhoto/${photoId}`, { comment: text, mentions })
      .then(() => {
        this.setState((prev) => ({
          commentTextByPhotoId: { ...prev.commentTextByPhotoId, [photoId]: "" },
          commentMentionsByPhotoId: { ...prev.commentMentionsByPhotoId, [photoId]: [] },
        }));
        this.fetchPhotos();
      })
      .catch((error) => {
        console.error("Failed to add comment:", error);
      });
  };

  mentionData() {
    return this.state.users.map((u) => ({ id: u._id, display: `${u.first_name} ${u.last_name}` }));
  }

  handleMentionChange = (photoId, event, newValue, newPlainTextValue, mentions) => {
    const ids = (mentions || []).map((m) => m.id).filter(Boolean);
    this.setState((prev) => ({
      commentTextByPhotoId: { ...prev.commentTextByPhotoId, [photoId]: newValue },
      commentMentionsByPhotoId: { ...prev.commentMentionsByPhotoId, [photoId]: ids },
    }));
  };

  refreshExtrasOnly = () => {
    const userId = this.props.match.params.userId;
    return axios
      .get(`/photosExtraOfUser/${userId}`)
      .then((extraRes) => {
        const extras = Array.isArray(extraRes.data) ? extraRes.data : [];
        const extrasByPhotoId = {};
        extras.forEach((e) => {
          if (e && e._id) {
            extrasByPhotoId[e._id] = e;
          }
        });
        this.setState({ extrasByPhotoId });
      })
      .catch((err) => console.error("Failed to refresh photo extras:", err));
  };

  toggleLike = (photoId) => {
    axios
      .post(`/photos/${photoId}/like`, {})
      .then(() => this.refreshExtrasOnly())
      .catch((err) => console.error("Failed to toggle like:", err));
  };

  toggleFavorite = (photoId, currentlyFavorited) => {
    const req = currentlyFavorited
      ? axios.delete(`/favorites/${photoId}`)
      : axios.post(`/favorites/${photoId}`, {});

    req
      .then(() => this.refreshExtrasOnly())
      .catch((err) => console.error("Failed to toggle favorite:", err));
  };

  deletePhoto = (photoId) => {
    const ok = window.confirm("Delete this photo permanently?");
    if (!ok) {
      return;
    }
    axios
      .delete(`/photos/${photoId}`)
      .then(() => this.fetchPhotos())
      .catch((err) => console.error("Failed to delete photo:", err));
  };

  deleteComment = (photoId, commentId) => {
    const ok = window.confirm("Delete this comment?");
    if (!ok) {
      return;
    }
    axios
      .delete(`/comments/${photoId}/${commentId}`)
      .then(() => this.fetchPhotos())
      .catch((err) => console.error("Failed to delete comment:", err));
  };

  beginTagSelection = (photoId, e) => {
    const imgRect = e.currentTarget.getBoundingClientRect();
    const startX = Math.min(Math.max(e.clientX - imgRect.left, 0), imgRect.width);
    const startY = Math.min(Math.max(e.clientY - imgRect.top, 0), imgRect.height);
    this.setState((prev) => ({
      taggingByPhotoId: {
        ...prev.taggingByPhotoId,
        [photoId]: {
          selecting: true,
          rect: { startX, startY, endX: startX, endY: startY, imgRect },
          selectedUserId: prev.taggingByPhotoId[photoId]?.selectedUserId || "",
        },
      },
    }));
  };

  updateTagSelection = (photoId, e) => {
    const st = this.state.taggingByPhotoId[photoId];
    if (!st || !st.selecting || !st.rect) {
      return;
    }
    const { imgRect } = st.rect;
    const endX = Math.min(Math.max(e.clientX - imgRect.left, 0), imgRect.width);
    const endY = Math.min(Math.max(e.clientY - imgRect.top, 0), imgRect.height);
    this.setState((prev) => ({
      taggingByPhotoId: {
        ...prev.taggingByPhotoId,
        [photoId]: { ...prev.taggingByPhotoId[photoId], rect: { ...prev.taggingByPhotoId[photoId].rect, endX, endY } },
      },
    }));
  };

  endTagSelection = (photoId) => {
    const st = this.state.taggingByPhotoId[photoId];
    if (!st) {
      return;
    }
    this.setState((prev) => ({
      taggingByPhotoId: {
        ...prev.taggingByPhotoId,
        [photoId]: { ...prev.taggingByPhotoId[photoId], selecting: false },
      },
    }));
  };

  submitTag = (photoId) => {
    const st = this.state.taggingByPhotoId[photoId];
    if (!st || !st.rect || !st.selectedUserId) {
      return;
    }
    const { imgRect, startX, startY, endX, endY } = st.rect;
    const left = Math.min(startX, endX);
    const top = Math.min(startY, endY);
    const right = Math.max(startX, endX);
    const bottom = Math.max(startY, endY);

    const widthPx = Math.max(1, right - left);
    const heightPx = Math.max(1, bottom - top);

    const x = left / imgRect.width;
    const y = top / imgRect.height;
    const width = widthPx / imgRect.width;
    const height = heightPx / imgRect.height;

    axios
      .post(`/photos/${photoId}/tags`, { user_id: st.selectedUserId, x, y, width, height })
      .then(() => this.refreshExtrasOnly())
      .catch((err) => console.error("Failed to submit tag:", err));
  };

  renderSelectionRect(photoId) {
    const st = this.state.taggingByPhotoId[photoId];
    if (!st || !st.rect) {
      return null;
    }
    const { startX, startY, endX, endY } = st.rect;
    const left = Math.min(startX, endX);
    const top = Math.min(startY, endY);
    const width = Math.max(1, Math.abs(endX - startX));
    const height = Math.max(1, Math.abs(endY - startY));
    return (
      <div
        style={{
          position: "absolute",
          left,
          top,
          width,
          height,
          border: "2px solid",
          pointerEvents: "none",
        }}
      />
    );
  }

  renderTagsOverlay(photoId) {
    const extra = this.state.extrasByPhotoId[photoId];
    const tags = extra && Array.isArray(extra.tags) ? extra.tags : [];
    if (tags.length === 0) {
      return null;
    }
    return tags.map((t) => {
      const left = `${(t.x || 0) * 100}%`;
      const top = `${(t.y || 0) * 100}%`;
      const width = `${(t.width || 0) * 100}%`;
      const height = `${(t.height || 0) * 100}%`;
      const name = t.user ? `${t.user.first_name} ${t.user.last_name}` : "Unknown";
      return (
        <div
          key={t._id || `${t.user_id}-${t.x}-${t.y}`}
          className="cs142-tag-box"
          style={{ position: "absolute", left, top, width, height, border: "2px solid", boxSizing: "border-box" }}
          title={name}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              padding: "2px 6px",
              fontSize: 12,
              display: "none",
            }}
            className="cs142-tag-label"
          >
            <Link to={`/users/${t.user_id}`} style={{ textDecoration: "none" }}>
              {name}
            </Link>
          </div>
        </div>
      );
    });
  }

  render() {
    const { photos, loading, error } = this.state;
    const userId = this.props.match.params.userId;
    return (
      <div>
        <Typography variant="h4" gutterBottom>
          Photos
        </Typography>
        <Typography variant="body1">User ID: {userId}</Typography>
        {loading ? (
          <Typography variant="body1">Loading photos...</Typography>
        ) : error ? (
          <Typography variant="body1">Failed to load photos. Please try again.</Typography>
        ) : photos.length === 0 ? (
          <Typography variant="body1">No photos for this user.</Typography>
        ) : (
          <>
            <Typography variant="body1">Number of photos: {photos.length}</Typography>
            {photos.map((photo) => {
              const comments = Array.isArray(photo.comments) ? photo.comments : [];
              const extra = this.state.extrasByPhotoId[photo._id] || {};
              const likesCount = typeof extra.likesCount === "number" ? extra.likesCount : 0;
              const liked = Boolean(extra.liked);
              const favorited = Boolean(extra.favorited);
              const isOwner =
                this.props.loggedInUser &&
                String(this.props.loggedInUser._id) === String(photo.user_id);

              const mentionStyle = {
                control: {
                  fontSize: 14,
                  border: "1px solid",
                  borderRadius: 4,
                  padding: 8,
                  minHeight: 40,
                },
                suggestions: {
                  list: { border: "1px solid", fontSize: 14 },
                  item: { padding: "5px 10px", borderBottom: "1px solid" },
                },
              };

              const tagState = this.state.taggingByPhotoId[photo._id] || {};

              return (
                <Card
                  key={photo._id}
                  style={{ marginBottom: "20px" }}
                  ref={(el) => {
                    this.photoCardRefs[photo._id] = el;
                  }}
                >
                  <div
                    style={{ position: "relative" }}
                    onMouseMove={(e) => this.updateTagSelection(photo._id, e)}
                    onMouseUp={() => this.endTagSelection(photo._id)}
                    onMouseLeave={() => this.endTagSelection(photo._id)}
                  >
                    <CardMedia
                      component="img"
                      height="300"
                      image={`/images/${photo.file_name}`}
                      alt="Photo"
                      onMouseDown={(e) => this.beginTagSelection(photo._id, e)}
                      style={{ userSelect: "none" }}
                    />
                    {this.renderTagsOverlay(photo._id)}
                    {this.renderSelectionRect(photo._id)}
                  </div>

                  <CardContent>
                    <Typography variant="body2" color="text.secondary">
                      {formatDate(photo.date_time)}
                    </Typography>

                    <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8, marginBottom: 8 }}>
                      <Button
                        variant={liked ? "contained" : "outlined"}
                        onClick={() => this.toggleLike(photo._id)}
                      >
                        {liked ? "Unlike" : "Like"} ({likesCount})
                      </Button>

                      <Button
                        variant={favorited ? "contained" : "outlined"}
                        disabled={favorited}
                        onClick={() => this.toggleFavorite(photo._id, favorited)}
                      >
                        {favorited ? "Favorited" : "Favorite"}
                      </Button>

                      {favorited ? (
                        <Button onClick={() => this.toggleFavorite(photo._id, true)}>
                          Remove Favorite
                        </Button>
                      ) : null}

                      {isOwner ? (
                        <Button color="error" variant="outlined" onClick={() => this.deletePhoto(photo._id)}>
                          Delete Photo
                        </Button>
                      ) : null}
                    </div>

                    <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
                      <FormControl size="small" style={{ minWidth: 220 }}>
                        <InputLabel id={`tag-user-${photo._id}`}>Tag user</InputLabel>
                        <Select
                          labelId={`tag-user-${photo._id}`}
                          label="Tag user"
                          value={tagState.selectedUserId || ""}
                          onChange={(e) => {
                            const v = e.target.value;
                            this.setState((prev) => ({
                              taggingByPhotoId: {
                                ...prev.taggingByPhotoId,
                                [photo._id]: { ...prev.taggingByPhotoId[photo._id], selectedUserId: v },
                              },
                            }));
                          }}
                        >
                          {this.state.users.map((u) => (
                            <MenuItem key={u._id} value={u._id}>
                              {u.first_name} {u.last_name}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                      <Button variant="contained" onClick={() => this.submitTag(photo._id)}>
                        Tag Selected Region
                      </Button>
                      <Typography variant="caption" color="text.secondary">
                        Drag on photo to draw rectangle.
                      </Typography>
                    </div>

                    <Typography variant="h6" gutterBottom>
                      Comments
                    </Typography>

                    <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
                      <div style={{ flexGrow: 1 }}>
                        <MentionsInput
                          value={this.state.commentTextByPhotoId[photo._id] || ""}
                          onChange={(event, newValue, newPlainTextValue, mentions) =>
                            this.handleMentionChange(photo._id, event, newValue, newPlainTextValue, mentions)
                          }
                          placeholder="Add a comment... Use @ to mention"
                          style={mentionStyle}
                          allowSuggestionsAboveCursor
                        >
                          <Mention
                            trigger="@"
                            data={this.mentionData()}
                            appendSpaceOnAdd
                            displayTransform={(id, display) => `@${display}`}
                          />
                        </MentionsInput>
                      </div>
                      <Button variant="contained" onClick={() => this.handleAddComment(photo._id)}>
                        Post
                      </Button>
                    </div>

                    {comments.length === 0 ? (
                      <Typography variant="body2">No comments.</Typography>
                    ) : (
                      <List>
                        {comments.map((comment) => (
                          <div key={comment._id}>
                            <ListItem>
                              <ListItemText
                                primary={
                                  comment.user ? (
                                    <Link to={`/users/${comment.user._id}`}>
                                      {comment.user.first_name} {comment.user.last_name}
                                    </Link>
                                  ) : (
                                    "Unknown user"
                                  )
                                }
                                secondary={
                                  <span>
                                    {`${formatDate(comment.date_time)}: ${comment.comment}`}
                                    {this.props.loggedInUser &&
                                    comment.user &&
                                    String(comment.user._id) === String(this.props.loggedInUser._id) ? (
                                      <Button
                                        size="small"
                                        color="error"
                                        onClick={() => this.deleteComment(photo._id, comment._id)}
                                        style={{ marginLeft: 8 }}
                                      >
                                        Delete
                                      </Button>
                                    ) : null}
                                  </span>
                                }
                              />
                            </ListItem>
                            <Divider />
                          </div>
                        ))}
                      </List>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </>
        )}
      </div>
    );
  }
}

export default UserPhotos;
