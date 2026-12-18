document.addEventListener("DOMContentLoaded", function() {
  let lazyCards = [].slice.call(document.querySelectorAll(".card-masonry .card"));
  
  if ("IntersectionObserver" in window) {
    let lazyCardObserver = new IntersectionObserver(function(entries, observer) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          let lazyCard = entry.target;
          let lazyImage = lazyCard.querySelector("img.lazyload");
          let lazySource = lazyCard.querySelector("source");
          
          if (lazyImage && lazyImage.dataset.src) {
            lazyImage.src = lazyImage.dataset.src;
            lazyImage.removeAttribute("data-src");
            lazyImage.classList.remove("lazyload");
            lazyImage.classList.add("loaded");
          }
          
          if (lazySource && lazySource.dataset.srcset) {
            lazySource.srcset = lazySource.dataset.srcset;
            lazySource.removeAttribute("data-srcset");
          }
          
          lazyCard.classList.add("loaded");
          observer.unobserve(lazyCard);
        }
      });
    }, {
      root: null,
      rootMargin: "0px",
      threshold: 0.1
    });

    lazyCards.forEach(function(lazyCard) {
      lazyCardObserver.observe(lazyCard);
    });
  } else {
    // Fallback for browsers that don't support IntersectionObserver
    lazyCards.forEach(function(lazyCard) {
      let lazyImage = lazyCard.querySelector("img.lazyload");
      let lazySource = lazyCard.querySelector("source");
      
      if (lazyImage && lazyImage.dataset.src) {
        lazyImage.src = lazyImage.dataset.src;
        lazyImage.removeAttribute("data-src");
        lazyImage.classList.remove("lazyload");
        lazyImage.classList.add("loaded");
      }
      
      if (lazySource && lazySource.dataset.srcset) {
        lazySource.srcset = lazySource.dataset.srcset;
        lazySource.removeAttribute("data-srcset");
      }
      
      lazyCard.classList.add("loaded");
    });
  }
});