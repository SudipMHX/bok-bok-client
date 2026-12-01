import Header from "../components/Header";
import Footer from "../components/Footer";

const MainLayout = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col px-3 sm:px-6">
      <header>
        <Header />
      </header>
      <main className="mt-6 flex-1">{children}</main>
      <footer className="mt-12">
        <Footer />
      </footer>
    </div>
  );
};

export default MainLayout;
