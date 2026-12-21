
function Footer() {
  return (
    <footer className="footer" id="about">
      <div className="footer-inner">
        <div>
          <h3>theblog.</h3>
          <p>Ideas, stories and things worth sharing.</p>
        </div>

        <p className="copyright">
          © {new Date().getFullYear()} The Blog. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

export default Footer;
