import React from "react";
import {
  Box,
  Card,
  CardActionArea,
  CardMedia,
  IconButton,
  Modal,
  Typography,
} from "@mui/material";
import axios from "axios";

function formatDate(dateString) {
  return new Date(dateString).toLocaleString();
}

const modalStyle = {
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  width: "80%",
  maxWidth: 800,
  bgcolor: "background.paper",
  border: "1px solid",
  boxShadow: 24,
  p: 2,
};

class Favorites extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      favorites: [],
      loading: true,
      error: false,
      modalOpen: false,
      modalPhoto: null,
    };
  }

  componentDidMount() {
    this.fetchFavorites();
  }

  fetchFavorites = () => {
    this.setState({ loading: true, error: false });
    axios
      .get("/favorites")
      .then((res) => {
        this.setState({ favorites: Array.isArray(res.data) ? res.data : [], loading: false });
      })
      .catch((err) => {
        console.error("Failed to fetch favorites:", err);
        this.setState({ favorites: [], loading: false, error: true });
      });
  };

  openModal = (photo) => {
    this.setState({ modalOpen: true, modalPhoto: photo });
  };

  closeModal = () => {
    this.setState({ modalOpen: false, modalPhoto: null });
  };

  removeFavorite = (photoId) => {
    axios
      .delete(`/favorites/${photoId}`)
      .then(() => this.fetchFavorites())
      .catch((err) => console.error("Failed to remove favorite:", err));
  };

  render() {
    const { favorites, loading, error, modalOpen, modalPhoto } = this.state;

    return (
      <div>
        <Typography variant="h4" gutterBottom>
          Favorites
        </Typography>

        {loading ? <Typography>Loading...</Typography> : null}
        {error ? <Typography>Failed to load favorites.</Typography> : null}

        {!loading && !error && favorites.length === 0 ? (
          <Typography>No favorited photos.</Typography>
        ) : null}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {favorites.map((p) => (
            <Card key={p._id} style={{ width: 160, position: "relative" }}>
              <IconButton
                aria-label="remove"
                size="small"
                style={{ position: "absolute", right: 0, top: 0, zIndex: 2 }}
                onClick={() => this.removeFavorite(p._id)}
              >
                x
              </IconButton>
              <CardActionArea onClick={() => this.openModal(p)}>
                <CardMedia
                  component="img"
                  height="120"
                  image={`/images/${p.file_name}`}
                  alt="favorite"
                />
              </CardActionArea>
            </Card>
          ))}
        </div>

        <Modal open={modalOpen} onClose={this.closeModal}>
          <Box sx={modalStyle}>
            {modalPhoto ? (
              <>
                <img
                  src={`/images/${modalPhoto.file_name}`}
                  alt="favorite large"
                  style={{ width: "100%", maxHeight: "70vh", objectFit: "contain" }}
                />
                <Typography variant="body2" color="text.secondary" style={{ marginTop: 8 }}>
                  {formatDate(modalPhoto.date_time)}
                </Typography>
              </>
            ) : null}
          </Box>
        </Modal>
      </div>
    );
  }
}

export default Favorites;
