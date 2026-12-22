import { useEffect, useState } from "react";
import { ArrowDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import BlogCard from "../components/BlogCard";
import api from "../services/api";

const PAGE_LIMIT = 6;

function Home() {
  const [blogs, setBlogs] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalBlogs: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Small debounce so we don't fire an API call on every single keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const fetchBlogs = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/blogs", {
          params: {
            page,
            limit: PAGE_LIMIT,
            search: searchQuery || undefined,
            sort,
          },
        });

        const data = response.data?.data;
        setBlogs(Array.isArray(data?.blogs) ? data.blogs : []);
        if (data?.pagination) {
          setPagination(data.pagination);
        }
      } catch (err) {
        console.error("Failed to fetch blogs:", {
          status: err.response?.status,
          url: err.config?.url,
          baseURL: err.config?.baseURL,
          message: err.response?.data?.message || err.message,
        });

        const message = err.response?.data?.message;
        if (err.response?.status === 403 && /CORS/i.test(message || "")) {
          setError("Backend CORS settings blocked this frontend domain. Please allow this origin on the server.");
        } else if (message) {
          setError(message);
        } else {
          setError("Unable to load articles right now. Please check your connection or backend server.");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchBlogs();
  }, [page, searchQuery, sort]);

  const handleSortChange = (e) => {
    setSort(e.target.value);
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    setPage(nextPage);
    const section = document.getElementById("articles");
    if (section) {
      section.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <>
      <Navbar />

      <main>
        <section className="container hero">
          <span className="eyebrow">Blog Page</span>
          <h1>
            Thoughts, stories &amp; <span>ideas</span> worth reading.
          </h1>
          <p className="hero-text">
            A quiet place for articles, notes, visuals, and everyday reflections
            on building software and staying curious.
          </p>
          <a href="#articles" className="explore-link">
            Explore latest articles
            <ArrowDown size={15} />
          </a>
        </section>

        <section className="articles-section" id="articles">
          <div className="container">
            <div className="articles-header">
              <div>
                <span className="eyebrow">THE ARCHIVE</span>
                <h2>Latest Articles</h2>
              </div>

              <div className="articles-controls">
                <div className="search-box">
                  <Search size={15} />
                  <input
                    type="text"
                    placeholder="Search by title..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    aria-label="Search blogs by title"
                  />
                </div>

                <select
                  className="sort-select"
                  value={sort}
                  onChange={handleSortChange}
                  aria-label="Sort articles"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="title">Title (A–Z)</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="empty-state">
                <h3>Loading articles...</h3>
                <p>Fetching the latest posts from the journal.</p>
              </div>
            ) : error ? (
              <div className="empty-state error-state">
                <h3>Could not load articles</h3>
                <p>{error}</p>
              </div>
            ) : blogs.length === 0 ? (
              <div className="empty-state">
                <h3>No articles found</h3>
                <p>
                  {searchQuery
                    ? `No posts matched "${searchQuery}". Try another keyword.`
                    : "No blog posts have been published yet. Check back soon."}
                </p>
              </div>
            ) : (
              <>
                <div className="blog-grid">
                  {blogs.map((blog) => (
                    <BlogCard key={blog._id} blog={blog} />
                  ))}
                </div>

                {pagination.totalPages > 1 && (
                  <nav className="pagination" aria-label="Blog pagination">
                    <button
                      type="button"
                      className="page-btn"
                      onClick={() => handlePageChange(pagination.currentPage - 1)}
                      disabled={!pagination.hasPrevPage}
                    >
                      <ChevronLeft size={15} />
                      Previous
                    </button>

                    <span className="page-info">
                      Page {pagination.currentPage} of {pagination.totalPages}
                    </span>

                    <button
                      type="button"
                      className="page-btn"
                      onClick={() => handlePageChange(pagination.currentPage + 1)}
                      disabled={!pagination.hasNextPage}
                    >
                      Next
                      <ChevronRight size={15} />
                    </button>
                  </nav>
                )}
              </>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}

export default Home;
