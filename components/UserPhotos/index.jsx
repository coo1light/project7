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
  TextField,
  Button,
} from "@mui/material";
import { Link } from "react-router-dom";
import axios from "axios";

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
      newCommentByPhotoId: {},
    };
  }

  componentDidMount() {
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

  fetchPhotos() {
    const userId = this.props.match.params.userId;
    axios
      .get(`/photosOfUser/${userId}`)
      .then((response) => {
        const photos = Array.isArray(response.data) ? response.data : [];
        this.setState({ photos, loading: false });
      })
      .catch((error) => {
        console.error("Failed to fetch photos:", error);
        this.setState({ error: true, loading: false });
      });
  }

  handleAddComment = (photoId) => {
    const text = (this.state.newCommentByPhotoId[photoId] || "").trim();
    if (!text) {
      return;
    }
    axios
      .post(`/commentsOfPhoto/${photoId}`, { comment: text })
      .then(() => {
        this.setState((prev) => ({
          newCommentByPhotoId: { ...prev.newCommentByPhotoId, [photoId]: "" },
        }));
        this.fetchPhotos();
      })
      .catch((error) => {
        console.error("Failed to add comment:", error);
      });
  };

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
              return (
              <Card key={photo._id} style={{ marginBottom: '20px' }}>
                <CardMedia
                  component="img"
                  height="300"
                  image={`/images/${photo.file_name}`}
                  alt="Photo"
                />
                <CardContent>
                  <Typography variant="body2" color="text.secondary">
                    {formatDate(photo.date_time)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Image file: {photo.file_name}
                  </Typography>
                  <Typography variant="h6" gutterBottom>
                    Comments
                  </Typography>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
                    <TextField
                      label="Add a comment"
                      value={this.state.newCommentByPhotoId[photo._id] || ""}
                      onChange={(e) => {
                        const value = e.target.value;
                        this.setState((prev) => ({
                          newCommentByPhotoId: {
                            ...prev.newCommentByPhotoId,
                            [photo._id]: value,
                          },
                        }));
                      }}
                      size="small"
                      fullWidth
                    />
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
                                (
                                  comment.user ? (
                                    <Link to={`/users/${comment.user._id}`}>
                                      {comment.user.first_name} {comment.user.last_name}
                                    </Link>
                                  ) : (
                                    "Unknown user"
                                  )
                                )
                              }
                              secondary={`${formatDate(comment.date_time)}: ${comment.comment}`}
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
