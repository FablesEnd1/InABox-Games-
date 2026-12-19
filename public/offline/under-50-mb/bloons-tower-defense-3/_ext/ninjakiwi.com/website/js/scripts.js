/* Initialize Swiper */

var swiper = new Swiper('#swiper_Games', {
    slidesPerView: 1,
    spaceBetween: 10,
    loop: true,
    navigation: {
        nextEl: '#swiperNext_Games',
        prevEl: '#swiperPrev_Games',
    },
    breakpoints: {
        640: {
            slidesPerView: 1,
            spaceBetween: 10,
        },
        768: {
            slidesPerView: 2,
            spaceBetween: 30,
        },
        1024: {
            slidesPerView: 3,
            spaceBetween: 40,
        },
    }
});


var swiper = new Swiper('.swiper-container-home', {
    speed: 1200,
    parallax: true,
    loop: true,
    autoHeight: true,
    autoplay: {
        delay: 8000,
        disableOnInteraction: false,
    },
    pagination: {
        el: '.swiper-pagination',
        clickable: true,
    },
    navigation: {
        nextEl: '.swiper-button-next',
        prevEl: '.swiper-button-prev',
    },
		
});







swiper.on('slideChangeTransitionEnd', function () {
    // Restart only the arriving slide after its transition finishes.
    var slide = swiper.slides && swiper.slides[swiper.activeIndex];
    var frame = slide && slide.querySelector('iframe');
    var stage = frame && frame.contentWindow && frame.contentWindow.stage;
    if (stage && typeof stage.getChildAt === 'function') {
        var animation = stage.getChildAt(0);
        if (animation && typeof animation.gotoAndPlay === 'function') {
            animation.gotoAndPlay(0);
        }
    }
});


/* Light YouTube Embeds by @labnol */
/* Web: http://labnol.org/?p=27941 */



document.addEventListener("DOMContentLoaded",
    function () {
        var div, n,
            v = document.getElementsByClassName("youtube-player");
        for (n = 0; n < v.length; n++) {
            div = document.createElement("div");
            div.setAttribute("data-id", v[n].dataset.id);
            div.innerHTML = labnolThumb(v[n].dataset.id);
            div.onclick = labnolIframe;
            v[n].appendChild(div);
        }
    });

function labnolThumb(id) {
    var thumb = '<img src="https://i.ytimg.com/vi/ID/hqdefault.jpg">',
        play = '<div class="play"></div>';
    return thumb.replace("ID", id) + play;
}

function labnolIframe() {
    var iframe = document.createElement("iframe");
    var embed = "https://www.youtube.com/embed/ID?autoplay=1";
    iframe.setAttribute("src", embed.replace("ID", this.dataset.id));
    iframe.setAttribute("frameborder", "0");
    iframe.setAttribute("allowfullscreen", "1");
    this.parentNode.replaceChild(iframe, this);
}

/* ---------------------------------------------- /*
 * Scroll Animation
 /* ---------------------------------------------- */
$(document).ready(function () {

  $(window).scroll(function() {
      if ($(this).scrollTop() > 100) {
          $('.scroll-up').fadeIn();
      } else {
          $('.scroll-up').fadeOut();
      }
  });

  $('a[href="#totop"]').click(function() {
      $('html, body').animate({ scrollTop: 0 }, 'slow');
      return false;
  });
  $('.section-scroll').bind('click', function(e) {
      var anchor = $(this);
      $('html, body').stop().animate({
          scrollTop: $(anchor.attr('href')).offset().top - 50
      }, 1000);
      e.preventDefault();
  });
});



