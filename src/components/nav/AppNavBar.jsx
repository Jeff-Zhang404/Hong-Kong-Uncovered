import { Container, Nav, Navbar } from "react-bootstrap";
import { Link, NavLink } from "react-router-dom";

const pages = [
  ["/", "Home Page"], ["/knowledge", "HK Knowledge"], ["/tourist", "Tourist Attractions"],
  ["/food", "Food"], ["/bookmark", "Bookmarks"], ["/planner", "Trip Planner"],
];

export default function AppNavBar() {
  return (
    <Navbar className="hk-navbar" bg="white" expand="lg" sticky="top" collapseOnSelect>
      <Container fluid>
        <Navbar.Brand as={Link} to="/">Hong Kong Uncovered</Navbar.Brand>
        <Navbar.Toggle aria-controls="main-navigation" />
        <Navbar.Collapse id="main-navigation">
          <Nav className="ms-auto">
            {pages.map(([path, title]) => (
              <Nav.Link as={NavLink} end eventKey={path} key={path} to={path}>{title}</Nav.Link>
            ))}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
